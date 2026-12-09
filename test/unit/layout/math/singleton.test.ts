import assert from "node:assert/strict";
import { test } from "vitest";
import { createBudget } from "../../../../src/layout/math/budget.js";
import { createInvocation } from "../../../../src/layout/math/invocation.js";
import { createModel } from "../../../../src/layout/math/ledger.js";
import {
  createScope,
  originalDomain,
} from "../../../../src/layout/math/scope.js";
import { solveSingleton } from "../../../../src/layout/math/singleton.js";
import { coordinateSpace } from "../../../../src/layout/math/values.js";

const q = (numerator: bigint, denominator = 1n) => ({ numerator, denominator });
const atom = (occurrence: string) => ({ kind: "atom", occurrence });
const row = (id: string, coefficients: bigint[], bound: bigint) => ({
  id,
  origin: id,
  row: {
    coefficients: coefficients.map((n) => q(n)),
    bound: q(bound),
    relation: "eq",
  },
});

function fixture(
  dimension: number,
  rows: ReturnType<typeof row>[],
  formula: unknown = { kind: "and", children: rows.map(({ id }) => atom(id)) },
) {
  const space = coordinateSpace({
    id: "test",
    frame: "independent",
    coordinates: Array.from({ length: dimension }, (_, i) => ({
      id: String(i),
      unit: "tick",
    })),
  });
  const model = createModel({
    space,
    revisionLabel: "fixture",
    measurement: "frozen",
    groups: [{ id: "facts", formula }],
    occurrences: rows,
  });
  return createScope(
    model,
    originalDomain(space, { kind: "grid", step: q(1n) }),
  );
}

function work(maxBits = 256, aborted = () => false) {
  const { invocation } = createInvocation({
    get aborted() {
      return aborted();
    },
  });
  return createBudget(
    {
      maxBits,
      maxDimension: 100,
      storage: 4000,
      counters: {
        work: 4000,
        booleanNodes: 100,
        arithmetic: 1000,
        allocatedSlots: 4000,
      },
    },
    invocation,
  );
}

test("ordered original rows force a rational point in a different axis order", () => {
  // y=1/2, 3x+y=-1 -> x=-1/2, then 2x+4z=5 -> z=3/2.
  const scope = fixture(3, [
    row("z", [2n, 0n, 4n], 5n),
    row("x", [3n, 1n, 0n], -1n),
    row("y", [0n, 2n, 0n], 1n),
    row("redundant", [6n, 2n, 0n], -2n),
  ]);
  const budget = work();
  const result = solveSingleton(scope, budget);
  assert.equal(result.kind, "singleton");
  assert.equal(result.scope, scope);
  assert.deepEqual(result.point, [q(-1n, 2n), q(1n, 2n), q(3n, 2n)]);
  assert.deepEqual(
    result.pivots.map(({ axis }) => axis),
    [1, 0, 2],
  );
  assert.equal(result.pivots[0]?.occurrence.origin, "y");
  assert.equal(result.pivots[2]?.occurrence.origin, "z");
  assert.ok(["x", "redundant"].includes(result.pivots[1]!.occurrence.origin));
  for (const pivot of result.pivots)
    assert.ok(scope.model.ledger.occurrences.includes(pivot.occurrence));
  const charged = budget.snapshot().settledSpent;
  result.release();
  result.release();
  assert.throws(() => result.point, /Released singleton/);
  assert.equal(budget.snapshot().storage.live, 0);
  assert.deepEqual(budget.snapshot().settledSpent, charged);
});

test("unary anchors take precedence over a relation and prove no membership", () => {
  const scope = fixture(2, [
    row("x", [1n, 0n], 0n),
    row("false", [-1n, 1n], 0n),
    row("y", [0n, 1n], 1n),
  ]);
  const budget = work();
  const result = solveSingleton(scope, budget);
  assert.equal(result.kind, "singleton");
  assert.deepEqual(result.point, [q(0n), q(1n)]);
  assert.deepEqual(
    result.pivots.map(({ occurrence }) => occurrence.origin).sort(),
    ["x", "y"],
  );
  budget.finish();
  assert.throws(() => result.scope, /Released singleton/);
  assert.throws(() => result.pivots, /Released singleton/);
});

test("neither OR alternatives nor a dense invertible pair supplies a pivot", () => {
  const rows = [row("first", [1n, 1n], 0n), row("second", [1n, -1n], 0n)];
  assert.deepEqual(solveSingleton(fixture(2, rows), work()), {
    kind: "unfixed",
  });
  const alternatives = [row("first", [1n], 0n), row("second", [1n], 1n)];
  const formula = {
    kind: "or",
    children: alternatives.map(({ id }) => atom(id)),
  };
  assert.deepEqual(solveSingleton(fixture(1, alternatives, formula), work()), {
    kind: "unfixed",
  });
});

test("signed minimum survives bounded unary substitution and weaker cap stops", () => {
  const scope = fixture(1, [row("anchor", [-1n], -(1n << 53n))]);
  const budget = work(55);
  const result = solveSingleton(scope, budget);
  assert.equal(result.kind, "singleton");
  assert.deepEqual(result.point, [q(1n << 53n)]);
  assert.equal(budget.snapshot().settledSpent.arithmetic, 8);
  result.release();
  const lower = work(54);
  assert.deepEqual(solveSingleton(scope, lower), {
    kind: "exhausted",
    resource: "bits",
  });
  assert.equal(lower.snapshot().storage.live, 0);
});

test("the second scan block observes cancellation and releases scratch", () => {
  const allZero = Array<bigint>(65).fill(0n);
  const scope = fixture(65, [row("zero", allZero, 0n)]);
  const budget = work(256, () => budget.snapshot().settledSpent.work >= 65);
  assert.deepEqual(solveSingleton(scope, budget), { kind: "cancelled" });
  assert.equal(budget.snapshot().settledSpent.work, 65);
  assert.equal(budget.snapshot().storage.live, 0);
});
