import assert from "node:assert/strict";
import { test } from "vitest";
import { proposeDifference } from "../../../src/layout/difference/graph.js";
import { createBudget } from "../../../src/layout/math/budget.js";
import { createInvocation } from "../../../src/layout/math/invocation.js";
import { createModel } from "../../../src/layout/math/ledger.js";
import { expectProof } from "../../../src/layout/math/proof-context.js";
import { inspectClaim, verify } from "../../../src/layout/math/proof.js";
import { createScope, originalDomain } from "../../../src/layout/math/scope.js";
import { coordinateSpace } from "../../../src/layout/math/values.js";
import { interruption, storage } from "../../../src/layout/shadow/work.js";

const q = (numerator: bigint, denominator = 1n) => ({ numerator, denominator });
const atom = (occurrence: string) => ({ kind: "atom", occurrence });

function row(id: string, expression: bigint[], bound: bigint, relation = "eq") {
  return {
    id,
    origin: id,
    row: {
      coefficients: expression.map((x) => q(x)),
      bound: q(bound),
      relation,
    },
  };
}

const space = coordinateSpace({
  id: "plane",
  frame: "original",
  coordinates: ["x", "y"].map((id) => ({ id, unit: "tick" })),
});

function fixture(rows: ReturnType<typeof row>[], disjunctive = false) {
  const model = createModel({
    space,
    revisionLabel: "r",
    measurement: "m",
    occurrences: rows,
    groups: [
      {
        id: "g",
        formula: {
          kind: disjunctive ? "or" : "and",
          children: rows.map(({ id }) => atom(id)),
        },
      },
    ],
  });
  return createScope(
    model,
    originalDomain(space, { kind: "grid", step: q(1n) }),
  );
}

function work(units = 10000) {
  const budget = createBudget(
    {
      counters: {
        work: units,
        arithmetic: 500,
        allocatedSlots: 1000,
        proofSteps: 400,
        booleanNodes: 500,
        admissionSteps: 50,
      },
      storage: 1000,
      maxBits: 128,
      maxDimension: 10,
    },
    createInvocation().invocation,
  );
  return { budget, owner: storage(budget) };
}

test("original exact positive cycle uses signed equality and positive inequality support", () => {
  // x=-2, y=3, x-y <= -6 cannot all hold. Exact sum of x-y<=-6,
  // -x<=2 and y<=3 is 0<=-1. The x row deliberately has scale 2.
  const rows = [
    row("x", [2n, 0n], -4n),
    row("y", [0n, 1n], 3n),
    row("gap", [1n, -1n], -6n, "le"),
  ];
  const scope = fixture(rows);
  const { budget, owner } = work();
  const proposal = proposeDifference(scope, budget, owner);
  assert.equal(proposal?.proposition, "empty");
  const checked = verify(expectProof(scope, "empty"), proposal.proof, budget);
  assert.equal(checked.kind, "checked");
  const evidence = inspectClaim(checked.claim);
  assert.equal(evidence?.kind, "linear");
  const weights = Object.fromEntries(
    evidence.terms.map(({ occurrence, weight }) => [occurrence.id, weight]),
  );
  assert.deepEqual(weights, { x: q(-1n, 2n), y: q(1n), gap: q(1n) });
  const foreign = fixture(rows);
  assert.equal(
    verify(
      expectProof(foreign, "empty"),
      { ...proposal.proof, scope: foreign },
      budget,
    ).kind,
    "rejected",
  );
  checked.claim.release();
  owner.release();
  assert.equal(budget.snapshot().storage.live, 0);
});

test("integral origin shifts, unsupported rows and budget exhaustion do not certify exclusions", () => {
  const scope = fixture([row("x", [2n, 0n], -4n), row("y", [0n, 1n], 3n)]);
  const { budget, owner } = work();
  const proposal = proposeDifference(scope, budget, owner);
  assert.equal(proposal?.proposition, "nonempty");
  assert.deepEqual(proposal.proof.point, [q(-2n), q(3n)]);
  const result = verify(expectProof(scope, "nonempty"), proposal.proof, budget);
  assert.equal(result.kind, "checked");
  result.claim.release();
  for (const bad of [
    fixture([row("finer", [2n, 0n], 1n)]),
    fixture([row("sum", [1n, 1n], 1n)]),
    fixture([row("under-or", [1n, 0n], 1n)], true),
  ])
    assert.equal(proposeDifference(bad, budget, owner), undefined);
  owner.release();
  const capped = work(0);
  assert.throws(
    () => proposeDifference(scope, capped.budget, capped.owner),
    (reason) =>
      interruption(reason).kind === "unresolved" &&
      interruption(reason).reason === "exhausted",
  );
  assert.equal(capped.budget.snapshot().storage.live, 0);
});
