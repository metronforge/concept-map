import assert from "node:assert/strict";
import { test } from "vitest";
import { createBudget } from "../../../../src/layout/math/budget.js";
import { createInvocation } from "../../../../src/layout/math/invocation.js";
import { createModel } from "../../../../src/layout/math/ledger.js";
import {
  findBranch,
  openBranch,
} from "../../../../src/layout/math/logical-branches.js";
import { walkBranches } from "../../../../src/layout/math/logical-walk.js";
import { expectProof } from "../../../../src/layout/math/proof-context.js";
import { inspectClaim, verify } from "../../../../src/layout/math/proof.js";
import type { Control } from "../../../../src/layout/math/resource-values.js";
import {
  createScope,
  originalDomain,
} from "../../../../src/layout/math/scope.js";
import { coordinateSpace } from "../../../../src/layout/math/values.js";
import { gridMember, integer, member } from "../../oracles/exact-membership.js";

const q = (numerator: bigint, denominator = 1n) => ({ numerator, denominator });
const atom = (occurrence: string) => ({ kind: "atom", occurrence });

const space = coordinateSpace({
  id: "plane",
  frame: "original",
  coordinates: [
    { id: "x", unit: "tick" },
    { id: "y", unit: "tick" },
  ],
});

function row(id: string, x: bigint, y: bigint, bound: bigint, relation = "le") {
  return {
    id,
    origin: `source:${id}`,
    row: { relation, coefficients: [q(x), q(y)], bound: q(bound) },
  };
}

function model(occurrences: readonly unknown[], formulas: readonly unknown[]) {
  return createModel({
    space,
    revisionLabel: "same label",
    measurement: "geometry",
    occurrences,
    groups: formulas.map((formula, id) => ({ id: String(id), formula })),
  });
}

function controls(
  branchVisits = 20,
  booleanNodes = 800,
  invocation = createInvocation().invocation,
) {
  return createBudget(
    {
      counters: {
        branchVisits,
        booleanNodes,
        work: 18000,
        proofSteps: 700,
        admissionSteps: 20,
        arithmetic: 500,
        allocatedSlots: 1800,
      },
      storage: 400,
      maxDimension: 2,
      maxBits: 64,
    },
    invocation,
  );
}

function granted<T>(result: Control<T>): T {
  assert.equal(result.kind, "allowed");
  return result.value;
}

test("a lazy identified split under conjunction does not visit a 2048-child OR", () => {
  const alternatives = Array.from({ length: 2048 }, () => ({ kind: "true" }));
  const source = model(
    [],
    [
      {
        kind: "and",
        children: [{ kind: "true" }, { kind: "or", children: alternatives }],
      },
    ],
  );
  const scope = createScope(
    source,
    originalDomain(space, { kind: "rational" }),
  );
  const budget = controls(1, 7);
  const found = granted(findBranch(scope, budget));
  assert.equal(found.kind, "split");
  assert.deepEqual(found.address, { root: 0, path: [1] });
  assert.equal(found.alternativeCount, 2048);
  const last = granted(openBranch(scope, found.address, 2047, budget))!;
  assert.equal(last.scope.model, scope.model);
  assert.equal(last.scope.domain, scope.domain);
  assert.equal(last.scope.selection, scope.selection);
  assert.equal(last.scope.branch.kind, "and");
  assert.equal(budget.snapshot().settledSpent.branchVisits, 1);
  assert.equal(found.release(), true);
  assert.equal(last.release(), true);
  assert.equal(budget.snapshot().storage.live, 0);
});

test("nested overlapping choices preserve original domain; parameter ticks are not original grid ticks", () => {
  const source = model(
    [
      row("left", 1n, 0n, 0n),
      row("right", 0n, 1n, 0n),
      row("same", -1n, 1n, 0n, "eq"),
    ],
    [
      atom("same"),
      {
        kind: "or",
        children: [
          atom("left"),
          {
            kind: "and",
            children: [
              { kind: "or", children: [atom("right"), { kind: "false" }] },
            ],
          },
        ],
      },
    ],
  );
  const domain = originalDomain(space, { kind: "grid", step: q(1n) });
  const scope = createScope(source, domain);
  // L(t)=(t+1/2,t+1/2) covers x=y over Q, with inverse t=x-1/2.
  const onOriginalGrid = [integer(0n), integer(0n)];
  const liftedFractionalParameter = [q(0n), q(0n)];
  const offGrid = [q(1n, 2n), q(1n, 2n)];
  const grid = {
    step: integer(1n),
    axes: [0, 1].map(() => ({ origin: integer(0n), first: -1n, last: 1n })),
  };
  const diagonal = {
    coefficients: [integer(-1n), integer(1n)],
    relation: "eq",
    right: integer(0n),
  } as const;
  assert.equal(member(diagonal, onOriginalGrid), true);
  assert.equal(
    member(diagonal, [
      [1n, 2n],
      [1n, 2n],
    ]),
    true,
  );
  assert.equal(gridMember(grid, onOriginalGrid), true);
  assert.equal(
    gridMember(grid, [
      [1n, 2n],
      [1n, 2n],
    ]),
    false,
  );
  const budget = controls();
  const seen: number[][] = [];
  for (const leaf of walkBranches(scope, budget)) {
    assert.equal(leaf.scope.model, source);
    assert.equal(leaf.scope.domain, domain);
    seen.push(leaf.trail.map((choice) => choice.alternative));
    if (!leaf.falseAt) {
      const expected = expectProof(leaf.scope, "nonempty");
      const result = verify(
        expected,
        {
          scope: leaf.scope,
          rule: "membership",
          point: liftedFractionalParameter,
        },
        budget,
      );
      assert.equal(result.kind, "checked");
      assert.equal(
        verify(
          expected,
          { scope: leaf.scope, rule: "membership", point: offGrid },
          budget,
        ).kind,
        "rejected",
      );
      result.claim.release();
    }
  }
  assert.deepEqual(seen, [[0], [1, 0], [1, 1]]);
  assert.equal(budget.snapshot().settledSpent.branchVisits, 4);
  assert.equal(budget.snapshot().storage.live, 0);
});

test.each(["exhausted", "cancelled"] as const)(
  "keep an independently checked partial claim after branch exploration is %s",
  (reason) => {
    const source = model(
      [row("first", 1n, 0n, 0n, "eq"), row("second", 1n, 0n, 2n, "eq")],
      [{ kind: "or", children: [atom("first"), atom("second")] }],
    );
    const scope = createScope(
      source,
      originalDomain(space, { kind: "rational" }),
    );
    const control = createInvocation();
    const budget = controls(1, 100, control.invocation);
    const walk = walkBranches(scope, budget);
    const step = walk.next();
    assert.equal(step.done, false);
    const first = step.value.scope;
    assert.equal(
      verify(
        expectProof(first, "nonempty"),
        { scope: first, rule: "membership", point: [q(2n), q(0n)] },
        budget,
      ).kind,
      "rejected",
    );
    const member = verify(
      expectProof(first, "nonempty"),
      { scope: first, rule: "membership", point: [q(0n), q(0n)] },
      budget,
    );
    assert.equal(member.kind, "checked");
    if (reason === "cancelled") control.cancel();
    const stopped = walk.next();
    assert.equal(stopped.done, true);
    assert.equal(stopped.value.kind, reason);
    assert.equal(budget.snapshot().settledSpent.branchVisits, 1);
    assert.equal(inspectClaim(member.claim)?.kind, "member");
    assert.equal(member.claim.expected.scope, first);
    // Receipt now independently owns the four slots of the retained branch.
    assert.ok(budget.snapshot().storage.live >= 5);
    member.claim.release();
    assert.equal(budget.snapshot().storage.live, 0);
  },
);
