import assert from "node:assert/strict";
import { test } from "vitest";
import { affineFeasibility } from "../../../../src/layout/math/affine-feasibility.js";
import { affineFixedness } from "../../../../src/layout/math/affine-fixedness.js";
import {
  reduceAffine,
  type WeightedOccurrence,
} from "../../../../src/layout/math/affine-reduction.js";
import { createBudget } from "../../../../src/layout/math/budget.js";
import { createInvocation } from "../../../../src/layout/math/invocation.js";
import { createModel } from "../../../../src/layout/math/ledger.js";
import {
  createScope,
  originalDomain,
} from "../../../../src/layout/math/scope.js";
import { coordinateSpace } from "../../../../src/layout/math/values.js";

const q = (numerator: bigint, denominator = 1n) => ({ numerator, denominator });
const atom = (occurrence: string) => ({ kind: "atom", occurrence });
const row = (id: string, vector: bigint[], bound: bigint, relation = "eq") => ({
  id,
  origin: id,
  row: { coefficients: vector.map((n) => q(n)), bound: q(bound), relation },
});

function setup(
  dimension: number,
  occurrences: ReturnType<typeof row>[],
  options: { formula?: unknown; grid?: boolean; branch?: unknown } = {},
) {
  const space = coordinateSpace({
    id: "axes",
    frame: "world",
    coordinates: Array.from({ length: dimension }, (_, i) => ({
      id: String(i),
      unit: "tick",
    })),
  });
  const model = createModel({
    revisionLabel: "test",
    measurement: "fixture",
    space,
    occurrences,
    groups: [
      {
        id: "facts",
        formula: options.formula ?? {
          kind: "and",
          children: occurrences.map(({ id }) => atom(id)),
        },
      },
    ],
  });
  const domain = originalDomain(
    space,
    options.grid ? { kind: "grid", step: q(1n) } : { kind: "rational" },
  );
  const control = createInvocation();
  const budget = createBudget(
    {
      storage: 10000,
      maxBits: 2048,
      maxDimension: 100,
      counters: {
        work: 100000,
        arithmetic: 100000,
        allocatedSlots: 100000,
        booleanNodes: 10000,
      },
    },
    control.invocation,
  );
  return { scope: createScope(model, domain, options.branch), budget, control };
}

function viewOf(fixture: ReturnType<typeof setup>) {
  const reduction = reduceAffine(fixture.scope, fixture.budget);
  assert.equal(reduction.kind, "view");
  return reduction.view;
}

function provesContradiction(
  terms: readonly WeightedOccurrence[],
  dimension: number,
) {
  const denom = terms.reduce(
    (product, { weight }) => product * weight.denominator,
    1n,
  );
  const weighted = (item: WeightedOccurrence) =>
    item.weight.numerator * (denom / item.weight.denominator);
  for (const item of terms) {
    if (item.occurrence.row.relation === "le") assert.ok(weighted(item) >= 0n);
  }
  for (let axis = 0; axis < dimension; axis++)
    assert.equal(
      terms.reduce(
        (sum, item) =>
          sum +
          weighted(item) * item.occurrence.row.coefficients[axis]!.numerator,
        0n,
      ),
      0n,
    );
  assert.ok(
    terms.reduce(
      (sum, item) => sum + weighted(item) * item.occurrence.row.bound.numerator,
      0n,
    ) < 0n,
  );
}

test("a rank-two affine map lifts the reduced feasible point through asymmetric constraints", () => {
  // 2x-y=1, z=5, y>=2; one free direction and x=(1+y)/2.
  const fixture = setup(3, [
    row("line", [2n, -1n, 0n], 1n),
    row("z", [0n, 0n, 1n], 5n),
    row("repeat", [4n, -2n, 0n], 2n),
    row("low", [0n, -1n, 0n], -2n, "le"),
  ]);
  const view = viewOf(fixture);
  assert.equal(view.kernel.length, 1);
  assert.equal(view.equalities.length, 3);
  const [dx, dy, dz] = view.kernel[0]!;
  assert.ok(dx!.numerator !== 0n && dy!.numerator !== 0n);
  assert.equal(
    2n * dx!.numerator * dy!.denominator,
    dy!.numerator * dx!.denominator,
  );
  assert.equal(dz!.numerator, 0n);
  const result = affineFeasibility(view);
  assert.equal(result.kind, "point-candidate");
  const [x, y, z] = result.point;
  assert.equal(z!.numerator, 5n * z!.denominator);
  assert.ok(y!.numerator >= 2n * y!.denominator);
  assert.equal(
    2n * x!.numerator * y!.denominator - y!.numerator * x!.denominator,
    x!.denominator * y!.denominator,
  );
  const fixed = affineFixedness(result, 2);
  assert.equal(fixed.result.kind, "fixed-candidate");
  assert.deepEqual(fixed.result.value, q(5n));
  assert.deepEqual(
    fixed.result.terms.map((term) => term.occurrence.id),
    ["z"],
  );
  assert.equal(affineFixedness(result, 0).result.kind, "unsupported");
  fixed.result.release();
  fixture.control.cancel();
  const interrupted = affineFixedness(result, 2);
  assert.equal(interrupted.result.kind, "cancelled");
  assert.equal(interrupted.witness, result);
  result.release();
  view.release();
  assert.equal(fixture.budget.snapshot().storage.live, 0);
  assert.throws(() => affineFeasibility(view), /live affine view/);
});

test("original-grid scope is retained without issuing a grid witness from rational simplex", () => {
  const fixture = setup(1, [row("half", [2n], 1n)], { grid: true });
  const view = viewOf(fixture);
  assert.equal(view.scope.domain.kind, "grid");
  assert.equal(view.kernel.length, 0);
  const result = affineFeasibility(view);
  assert.equal(result.kind, "point-candidate");
  assert.equal(result.domain, "rational-relaxation");
  assert.deepEqual(result.point, [q(1n, 2n)]);
  result.release();
  view.release();
});

test("mixed and pure equality contradictions lift to signed sums of original rows", () => {
  const mixed = setup(2, [
    row("eq", [1n, -1n], 0n),
    row("upper", [1n, 0n], 0n, "le"),
    row("lower", [0n, -1n], -1n, "le"),
  ]);
  const view = viewOf(mixed);
  const result = affineFeasibility(view);
  assert.equal(result.kind, "linear-candidate");
  provesContradiction(result.terms, 2);
  result.release();
  view.release();
  const equality = setup(1, [row("a", [1n], 0n), row("b", [1n], 1n)]);
  const impossible = reduceAffine(equality.scope, equality.budget);
  assert.equal(impossible.kind, "linear-candidate");
  provesContradiction(impossible.terms, 1);
  impossible.release();
});

test("an alternative cannot become an unconditional affine equation", () => {
  const fixture = setup(1, [row("a", [1n], 0n), row("b", [1n], 1n)], {
    formula: { kind: "or", children: [atom("a"), atom("b")] },
    branch: { formula: atom("local"), occurrences: [row("local", [1n], 1n)] },
  });
  const view = viewOf(fixture);
  assert.equal(view.scope, fixture.scope);
  assert.deepEqual(view.point, [q(1n)]);
  assert.deepEqual(
    view.equalities.map(({ id }) => id),
    ["local"],
  );
  assert.equal(affineFeasibility(view).kind, "unsupported");
  view.release();
});

test("zero-dimensional constant systems retain exact feasibility semantics", () => {
  const yes = setup(0, [row("constant", [], 1n, "le")]);
  const yesView = viewOf(yes);
  const point = affineFeasibility(yesView);
  assert.equal(point.kind, "point-candidate");
  assert.deepEqual(point.point, []);
  point.release();
  yesView.release();
  const no = setup(0, [row("constant", [], -1n, "le")]);
  const noView = viewOf(no);
  const proof = affineFeasibility(noView);
  assert.equal(proof.kind, "linear-candidate");
  provesContradiction(proof.terms, 0);
  proof.release();
  noView.release();
});

test("exhausted classification retains a previously produced witness and does not refund work", () => {
  const fixture = setup(1, [row("unit", [1n], 1n)]);
  const view = viewOf(fixture);
  const point = affineFeasibility(view);
  assert.equal(point.kind, "point-candidate");
  assert.equal(
    fixture.budget.charge({ work: fixture.budget.snapshot().available.work })
      .kind,
    "allowed",
  );
  const exhausted = affineFixedness(point, 0);
  assert.deepEqual(exhausted.result, { kind: "exhausted", resource: "work" });
  assert.equal(exhausted.witness, point);
  assert.deepEqual(exhausted.witness.point, [q(1n)]);
  point.release();
  view.release();
  assert.equal(fixture.budget.snapshot().settledSpent.work, 100000);
});

function provesBound(
  terms: readonly WeightedOccurrence[],
  coefficients: bigint[],
  bound: bigint,
) {
  const denom = terms.reduce(
    (product, { weight }) => product * weight.denominator,
    1n,
  );
  const weight = (term: WeightedOccurrence) =>
    term.weight.numerator * (denom / term.weight.denominator);
  const sum = (value: (term: WeightedOccurrence) => bigint) =>
    terms.reduce((total, entry) => total + weight(entry) * value(entry), 0n);
  for (const entry of terms)
    if (entry.occurrence.row.relation === "le") assert.ok(weight(entry) >= 0n);
  for (const [axis, coefficient] of coefficients.entries())
    assert.equal(
      sum((entry) => entry.occurrence.row.coefficients[axis]!.numerator),
      coefficient * denom,
    );
  assert.equal(
    sum((entry) => entry.occurrence.row.bound.numerator),
    bound * denom,
  );
}

test("inequality-implied fixedness lifts two independent original bounds", () => {
  // The affine kernel alone allows x to move. y≤−1 and −y≤1 force y=−1.
  // x−2y=3 then gives x=1. The proof for x must include the affine equality.
  const fixture = setup(2, [
    row("link", [1n, -2n], 3n),
    row("right", [0n, 1n], -1n, "le"),
    row("left", [0n, -1n], 1n, "le"),
    row("redundant", [0n, 2n], -2n, "le"),
  ]);
  const view = viewOf(fixture);
  assert.ok(view.kernel.some((column) => column[0]!.numerator !== 0n));
  const point = affineFeasibility(view);
  assert.equal(point.kind, "point-candidate");
  const classification = affineFixedness(point, 0);
  assert.equal(classification.result.kind, "bounded-fixed-candidate");
  assert.deepEqual(classification.result.value, q(1n));
  provesBound(classification.result.lower, [-1n, 0n], -1n);
  provesBound(classification.result.upper, [1n, 0n], 1n);
  classification.result.release();
  point.release();
  view.release();
  assert.equal(fixture.budget.snapshot().storage.live, 0);
});

test("distinct finite extrema do not imply fixedness at a simplex incumbent", () => {
  const fixture = setup(1, [
    row("upper", [1n], 2n, "le"),
    row("lower", [-1n], -1n, "le"),
  ]);
  const view = viewOf(fixture);
  const point = affineFeasibility(view);
  assert.equal(point.kind, "point-candidate");
  const classification = affineFixedness(point, 0);
  assert.equal(classification.result.kind, "unsupported");
  assert.equal(classification.witness, point);
  point.release();
  view.release();
});

test("arithmetic exhaustion inside a bound solve keeps the incumbent and frees scratch", () => {
  const fixture = setup(1, [
    row("upper", [1n], 1n, "le"),
    row("lower", [-1n], -1n, "le"),
  ]);
  const view = viewOf(fixture);
  const point = affineFeasibility(view);
  assert.equal(point.kind, "point-candidate");
  const limit = fixture.budget.snapshot().available.arithmetic;
  assert.equal(fixture.budget.arithmetic(0, 0n, limit - 1).kind, "allowed");
  const before = fixture.budget.snapshot();
  const exhausted = affineFixedness(point, 0);
  const after = fixture.budget.snapshot();
  assert.deepEqual(exhausted.result, {
    kind: "exhausted",
    resource: "arithmetic",
  });
  assert.equal(exhausted.witness, point);
  assert.equal(after.storage.live, before.storage.live);
  assert.equal(
    after.settledSpent.arithmetic,
    before.settledSpent.arithmetic + 1,
  );
  point.release();
  view.release();
});
