import assert from "node:assert/strict";
import { test } from "vitest";
import { affineFeasibility } from "../../../../src/layout/math/affine-feasibility.js";
import { reduceAffine } from "../../../../src/layout/math/affine-reduction.js";
import { withAffineBorrow } from "../../../../src/layout/math/affine-view.js";
import { createBudget } from "../../../../src/layout/math/budget.js";
import {
  borrowGrid,
  deriveGrid,
  inspectGrid,
} from "../../../../src/layout/math/grid-lattice.js";
import { createInvocation } from "../../../../src/layout/math/invocation.js";
import { createModel } from "../../../../src/layout/math/ledger.js";
import { walkBranches } from "../../../../src/layout/math/logical-walk.js";
import {
  createScope,
  originalDomain,
} from "../../../../src/layout/math/scope.js";
import { coordinateSpace } from "../../../../src/layout/math/values.js";

const q = (numerator: bigint) => ({ numerator, denominator: 1n });
const atom = (occurrence: string) => ({ kind: "atom", occurrence });
const row = (id: string, a: bigint, b: bigint, bound: bigint) => ({
  id,
  origin: id,
  row: { relation: "eq", coefficients: [q(a), q(b)], bound: q(bound) },
});
const x0 = row("x0", 1n, 0n, 2n);
const x1 = row("x1", 1n, 0n, 5n);
const y0 = row("y0", 0n, 1n, 3n);
const y1 = row("y1", 0n, 1n, 7n);
const space = coordinateSpace({
  id: "ancestry",
  frame: "frame",
  coordinates: [
    { id: "x", unit: "u" },
    { id: "y", unit: "u" },
  ],
});
const grid = originalDomain(space, { kind: "grid", step: q(1n) });
const limits = {
  storage: 4000,
  maxBits: 128,
  maxDimension: 20,
  counters: {
    work: 30000,
    arithmetic: 8000,
    allocatedSlots: 10000,
    booleanNodes: 1000,
    branchVisits: 1000,
  },
};
const budget = (storage = limits.storage) =>
  createBudget({ ...limits, storage }, createInvocation().invocation);

function pair(contradictory = false) {
  const other = row("fixed", 1n, 0n, 1n);
  const model = createModel({
    space,
    revisionLabel: "r",
    measurement: "m",
    occurrences: [x0, x1, y0, y1, ...(contradictory ? [other] : [])],
    groups: [
      { id: "x", formula: { kind: "or", children: [atom("x0"), atom("x1")] } },
      { id: "y", formula: { kind: "or", children: [atom("y0"), atom("y1")] } },
      ...(contradictory ? [{ id: "fixed", formula: atom("fixed") }] : []),
    ],
  });
  const walking = budget();
  const walk = walkBranches(createScope(model, grid), walking);
  const first = walk.next();
  if (first.done) throw new Error("Expected first leaf");
  const flat = createScope(model, grid, {
    occurrences: [x0, y0],
    formula: {
      kind: "and",
      children: [
        { kind: "and", children: [{ kind: "true" }, atom("x0")] },
        atom("y0"),
      ],
    },
  });
  return { nested: first.value.scope, flat, walk, walking };
}

test.each(["affine", "grid"] as const)(
  "%s view pays the full ancestry after the walk and releases it after a borrow",
  (kind) => {
    const { nested, flat, walk, walking } = pair();
    const nestedBudget = budget();
    const flatBudget = budget();
    const base =
      kind === "affine"
        ? reduceAffine(flat, flatBudget)
        : deriveGrid(flat, flatBudget);
    const derived =
      kind === "affine"
        ? reduceAffine(nested, nestedBudget)
        : deriveGrid(nested, nestedBudget);
    if (!("view" in base) || !("view" in derived))
      throw new Error("Expected view");
    walk.next();
    walk.return();
    assert.equal(walking.snapshot().storage.live, 0);
    assert.equal(derived.view.scope, nested);
    if (derived.kind === "view")
      assert.deepEqual(affineFeasibility(derived.view), {
        kind: "unsupported",
        reason: "residual-formula",
      });
    const before = nestedBudget.snapshot();
    assert.equal(before.storage.live - flatBudget.snapshot().storage.live, 8);
    const dispose = () => {
      derived.view.release();
      derived.view.release();
      assert.equal(nestedBudget.snapshot().storage.live, before.storage.live);
    };
    if (derived.kind === "view") withAffineBorrow(derived.view, dispose);
    else borrowGrid(derived.view, nestedBudget, dispose);
    assert.equal(nestedBudget.snapshot().storage.live, 0);
    assert.deepEqual(nestedBudget.snapshot().settledSpent, before.settledSpent);
    base.view.release();
  },
);

test("a retained linear reduction owns its nested scope through ancestor closure", () => {
  const { nested, flat, walk, walking } = pair(true);
  const root = budget();
  const reservation = root.reserve({
    counters: { ...limits.counters, work: 20000 },
    storage: 2000,
  });
  if (reservation.kind !== "allowed") throw new Error(reservation.kind);
  const child = reservation.value;
  const plain = budget();
  const base = reduceAffine(flat, plain);
  const result = reduceAffine(nested, child);
  if (base.kind !== "linear-candidate" || result.kind !== "linear-candidate")
    throw new Error("Expected contradictory equations");
  walk.return();
  assert.equal(walking.snapshot().storage.live, 0);
  assert.equal(result.scope, nested);
  assert.equal(
    child.snapshot().storage.live - plain.snapshot().storage.live,
    8,
  );
  const before = child.snapshot().settledSpent.allocatedSlots;
  root.finish();
  result.release();
  result.release();
  assert.equal(child.snapshot().storage.live, 0);
  assert.equal(root.snapshot().settledSpent.allocatedSlots, before);
  base.release();
});

test.each([reduceAffine, deriveGrid])(
  "%s declines an otherwise feasible storage cap and unwinds",
  (derive) => {
    const { nested, flat, walk } = pair();
    const plain = budget();
    const base = derive(flat, plain);
    if (!("view" in base)) throw new Error("Expected flat view");
    const capped = budget(plain.snapshot().storage.peakCommitted + 7);
    const denied = derive(nested, capped);
    assert.deepEqual(denied, { kind: "exhausted", resource: "storage" });
    assert.equal(capped.snapshot().storage.live, 0);
    assert.ok(capped.snapshot().settledSpent.allocatedSlots > 0);
    base.view.release();
    walk.return();
  },
);

test("an ancestor close removes the retained grid payload and settles cumulative charges", () => {
  const { nested, walk } = pair();
  const root = budget();
  const reservation = root.reserve({
    counters: { ...limits.counters, work: 20000 },
    storage: 2000,
  });
  if (reservation.kind !== "allowed") throw new Error(reservation.kind);
  const child = reservation.value;
  const result = deriveGrid(nested, child);
  if (result.kind !== "checked") throw new Error(result.kind);
  walk.return();
  assert.equal(inspectGrid(result.view)?.kind, "lattice");
  const before = child.snapshot().settledSpent.allocatedSlots;
  root.finish();
  result.view.release();
  assert.equal(inspectGrid(result.view), undefined);
  assert.equal(child.snapshot().storage.live, 0);
  assert.equal(root.snapshot().settledSpent.allocatedSlots, before);
});
