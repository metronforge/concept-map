import { expect, test } from "vitest";
import { createBudget } from "../../../src/layout/math/budget.js";
import type { Formula } from "../../../src/layout/math/formula.js";
import { createInvocation } from "../../../src/layout/math/invocation.js";
import { createModel } from "../../../src/layout/math/ledger.js";
import { createRevisionSlot } from "../../../src/layout/math/revision-trial.js";
import {
  createScope,
  originalDomain,
  type Scope,
} from "../../../src/layout/math/scope.js";
import { coordinateSpace } from "../../../src/layout/math/values.js";
import { selectRelationPreferences } from "../../../src/layout/policy/relation-preferences.js";
import type {
  Ports,
  PreferredHint,
} from "../../../src/layout/policy/relation-port.js";
import {
  gridMembers,
  integer,
  type Formula as OracleFormula,
  type Point,
} from "../oracles/exact-membership.js";

const space = coordinateSpace({
  id: "policy",
  frame: "fixture",
  coordinates: [
    { id: "x", unit: "q" },
    { id: "y", unit: "q" },
  ],
});
const domain = originalDomain(space, { kind: "rational" });
const rational = (n: bigint) => ({ numerator: n, denominator: 1n });
const row = (name: string, left: readonly bigint[], right: bigint) => ({
  id: name,
  origin: name,
  row: {
    coefficients: left.map(rational),
    bound: rational(right),
    relation: "eq",
  },
});
function model(name: string, rows: ReturnType<typeof row>[]) {
  return createModel({
    space,
    revisionLabel: name,
    measurement: "fixture",
    occurrences: rows,
    groups: [
      {
        id: name,
        formula: {
          kind: "and",
          children: rows.map(({ id }) => ({ kind: "atom", occurrence: id })),
        },
      },
    ],
  });
}
const base = createScope(
  model("required", [row("later x=0", [1n, 0n], 0n)]),
  domain,
);
function hint(
  path: string,
  rows: ReturnType<typeof row>[],
  kind: PreferredHint["kind"] = "relation",
): PreferredHint {
  return { path, kind, mandatory: base.model, predicate: model(path, rows) };
}
const xOneYTwo = hint("earlier", [
  row("x=1", [1n, 0n], 1n),
  row("y=2", [0n, 1n], 2n),
]);
const yOne = hint("y=1", [row("y=1", [0n, 1n], 1n)], "sameRank");
const yTwo = hint("y=2", [row("y=2", [0n, 1n], 2n)]);
const yZero = hint("y=0", [row("y=0", [0n, 1n], 0n)]);
function resources(control = createInvocation(), work = 5000) {
  return createBudget(
    {
      counters: {
        work,
        arithmetic: 5000,
        allocatedSlots: 5000,
        booleanNodes: 5000,
      },
      storage: 5000,
      maxDimension: 5,
      maxBits: 50,
    },
    control.invocation,
  );
}
function formula(input: Formula): OracleFormula {
  if (input.kind === "atom") {
    const { row } = input.occurrence;
    return {
      coefficients: row.coefficients.map(({ numerator, denominator }) => [
        numerator,
        denominator,
      ]),
      right: [row.bound.numerator, row.bound.denominator],
      relation: row.relation,
    };
  }
  if (input.kind === "and") return { and: input.children.map(formula) };
  if (input.kind === "or") return { or: input.children.map(formula) };
  return input.kind === "true" ? { and: [] } : { or: [] };
}
const solve: Ports<Point>["feasible"] = (scope) => {
  const candidate = gridMembers(
    {
      and: [
        ...scope.model.ledger.groups.map(({ formula: f }) => formula(f)),
        formula(scope.selection),
      ],
    },
    {
      step: integer(1n),
      axes: [0, 1].map(() => ({ origin: integer(0n), first: 0n, last: 2n })),
    },
  ).next().value as Point | undefined;
  return candidate
    ? { kind: "feasible", scope, candidate }
    : { kind: "excluded", scope };
};
const compatible: Ports<Point>["route"] = ({ scope, candidate }) => ({
  kind: "compatible",
  scope,
  candidate,
});

test("required feasibility precedes earlier preferences and rejection rolls back both axes", () => {
  const seen: Scope[] = [];
  const slot = createRevisionSlot(base);
  const result = selectRelationPreferences(
    slot,
    base,
    [xOneYTwo, yOne],
    {
      feasible(scope, budget) {
        seen.push(scope);
        return solve(scope, budget);
      },
      route: compatible,
    },
    resources(),
  );
  expect(seen[0]).toBe(base);
  expect(seen.every(({ model }) => model === base.model)).toBe(true);
  expect(result.decisions).toEqual([
    { path: "earlier", kind: "dropped", reason: "selection-excluded" },
    { path: "y=1", kind: "accepted" },
  ]);
  if (result.kind !== "selected") throw new Error("Expected selected");
  expect(result.candidate.candidate).toEqual([integer(0n), integer(1n)]);
  expect(slot.current()).toBe(result.candidate.scope);
  expect(base.model.ledger.occurrences.map(({ id }) => id)).toEqual([
    "later x=0",
  ]);
});

test("only the stated-relation source order resolves conflicting preferences", () => {
  for (const [first, second] of [
    [yOne, yTwo],
    [yTwo, yOne],
  ]) {
    const result = selectRelationPreferences(
      createRevisionSlot(base),
      base,
      [first!, second!],
      {
        feasible: solve,
        route: compatible,
      },
      resources(),
    );
    expect(result.decisions).toEqual([
      { path: second!.path, kind: "dropped", reason: "selection-excluded" },
      { path: first!.path, kind: "accepted" },
    ]);
  }
});

test("route refusal visits feasible prefixes in reverse and retains the original base candidate", () => {
  const attempts: Scope[] = [];
  const budget = resources();
  const slot = createRevisionSlot(base);
  const baseCandidate = [integer(0n), integer(0n)] as const;
  const result = selectRelationPreferences(
    slot,
    base,
    [yZero, yZero],
    {
      feasible(scope, budget) {
        return scope === base
          ? { scope, kind: "feasible", candidate: baseCandidate }
          : solve(scope, budget);
      },
      route({ scope, candidate }) {
        attempts.push(scope);
        return {
          kind: scope === base ? "compatible" : "refused",
          scope,
          candidate,
        };
      },
    },
    budget,
  );
  expect(attempts).toHaveLength(3);
  expect(attempts[2]).toBe(base);
  expect(attempts[0]).not.toBe(attempts[1]);
  if (result.kind !== "selected") throw new Error("Expected selected");
  expect(result.candidate.candidate).toBe(baseCandidate);
  expect(result.decisions).toEqual(
    Array.from({ length: 2 }, () => ({
      kind: "dropped",
      path: "y=0",
      reason: "routing-refused",
    })),
  );
  expect(slot.current()).toBe(base);
  expect(budget.snapshot().storage.live).toBe(0);
  expect(budget.snapshot().settledSpent.work).toBeGreaterThan(0);
});

test("free, side and pin are isolated from stated-relation application", () => {
  const preferences = (["free", "side", "pin"] as const).map((kind) =>
    hint(kind, [], kind),
  );
  const slot = createRevisionSlot(base);
  let checks = 0;
  const result = selectRelationPreferences(
    slot,
    base,
    preferences,
    {
      feasible(scope, budget) {
        checks++;
        return solve(scope, budget);
      },
      route: compatible,
    },
    resources(),
  );
  expect(checks).toBe(1);
  expect(result.kind).toBe("selected");
  expect(result.decisions).toEqual(
    preferences.map(({ path }) => ({ path, kind: "unsupported" })),
  );
  expect(slot.current()).toBe(base);
});

test("budget exhaustion and interruption produce no candidate publication", () => {
  const slot = createRevisionSlot(base);
  expect(
    selectRelationPreferences(
      slot,
      base,
      [yOne],
      {
        feasible: solve,
        route: compatible,
      },
      resources(createInvocation(), 1),
    ).kind,
  ).toBe("exhausted");
  const control = createInvocation();
  const budget = resources(control);
  const result = selectRelationPreferences(
    slot,
    base,
    [yOne],
    {
      feasible: solve,
      route(input, invocation) {
        invocation.charge({ work: 3 });
        control.cancel();
        return compatible(input, invocation);
      },
    },
    budget,
  );
  expect(result.kind).toBe("cancelled");
  expect(slot.current()).toBe(base);
  expect(budget.snapshot().settledSpent.work).toBeGreaterThan(3);
  expect(budget.snapshot().storage.live).toBe(0);
});

test("a stale transaction cannot publish even when reentrant publication restores the same scope", () => {
  const slot = createRevisionSlot(base);
  const result = selectRelationPreferences(
    slot,
    base,
    [yOne],
    {
      feasible: solve,
      route(input, budget) {
        const other = slot.begin(budget);
        if (other.kind !== "allowed") throw new Error("Expected trial");
        expect(other.value.publish(base).kind).toBe("allowed");
        return compatible(input, budget);
      },
    },
    resources(),
  );
  expect(result.kind).toBe("stale");
  expect(slot.current()).toBe(base);
});

test("a timeout is unresolved routing for the exact candidate scope", () => {
  const slot = createRevisionSlot(base);
  const result = selectRelationPreferences(
    slot,
    base,
    [yOne],
    {
      feasible: solve,
      route: ({ scope, candidate }) => ({ kind: "timeout", scope, candidate }),
    },
    resources(),
  );
  expect(result.kind).toBe("routing");
  if (result.kind !== "routing") throw new Error("Expected timeout");
  expect(result.result).toBe("timeout");
  expect(result.preference).toBe("y=1");
  expect(result.decisions).toEqual([]);
  expect(slot.current()).toBe(base);
});
