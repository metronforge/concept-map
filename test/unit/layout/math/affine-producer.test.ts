import assert from "node:assert/strict";
import { test } from "vitest";
import { affineFeasibility } from "../../../../src/layout/math/affine-feasibility.js";
import { affineFixedness } from "../../../../src/layout/math/affine-fixedness.js";
import {
  reduceAffine,
  type WeightedOccurrence,
} from "../../../../src/layout/math/affine-reduction.js";
import { createBudget } from "../../../../src/layout/math/budget.js";
import {
  createInvocation,
  type CancellationSignal,
} from "../../../../src/layout/math/invocation.js";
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
  options: {
    formula?: unknown;
    grid?: boolean;
    branch?: unknown;
    signal?: CancellationSignal;
  } = {},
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
  const control = createInvocation(options.signal);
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
  assert.deepEqual(affineFeasibility(view), { kind: "closed" });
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

const singleton = () => [
  row("upper", [1n], 1n, "le"),
  row("lower", [-1n], -1n, "le"),
];

test("an adapter exception during classification is an execution error with the same incumbent", () => {
  let observe = () => false;
  const fixture = setup(1, singleton(), {
    signal: {
      get aborted() {
        return observe();
      },
    },
  });
  const view = viewOf(fixture);
  const point = affineFeasibility(view);
  assert.equal(point.kind, "point-candidate");
  assert.throws(() => affineFixedness(point, 2), RangeError);
  const before = fixture.budget.snapshot();
  observe = () => {
    if (
      fixture.budget.snapshot().settledSpent.arithmetic >
      before.settledSpent.arithmetic
    )
      throw new TypeError("source cancellation observer failed");
    return false;
  };
  const stopped = affineFixedness(point, 0);
  assert.deepEqual(stopped.result, {
    kind: "execution-error",
    reason: "budget-operation-threw",
  });
  assert.equal(stopped.witness, point);
  const after = fixture.budget.snapshot();
  assert.equal(after.storage.live, before.storage.live);
  assert.equal(
    after.settledSpent.arithmetic,
    before.settledSpent.arithmetic + 1,
  );
  assert.equal(affineFixedness(point, 0).result.kind, "cancelled");
  point.release();
  view.release();
  assert.equal(fixture.budget.snapshot().storage.live, 0);
});

test("a cancelling adapter throwing a resource-shaped value cannot spoof contradiction or exhaustion", () => {
  let armed = false;
  let reads = 0;
  const fixture = setup(1, singleton(), {
    signal: {
      get aborted() {
        if (armed && ++reads === 9)
          throw { kind: "exhausted", resource: "work" };
        return false;
      },
    },
  });
  const view = viewOf(fixture);
  const before = fixture.budget.snapshot();
  armed = true;
  assert.deepEqual(affineFeasibility(view), {
    kind: "execution-error",
    reason: "budget-operation-threw",
  });
  assert.equal(fixture.budget.snapshot().storage.live, before.storage.live);
  assert.ok(
    fixture.budget.snapshot().settledSpent.allocatedSlots >
      before.settledSpent.allocatedSlots,
  );
  view.release();
  assert.equal(fixture.budget.snapshot().storage.live, 0);
});

test("the immutable view reuses its projection and new invocations pay independently", () => {
  const first = setup(1, singleton());
  const view = viewOf(first);
  const measure = (owner: typeof first, candidate: typeof view) => {
    const before = owner.budget.snapshot();
    const witness = affineFeasibility(candidate);
    assert.equal(witness.kind, "point-candidate");
    assert.deepEqual(witness.point, [q(1n)]);
    witness.release();
    return (
      owner.budget.snapshot().settledSpent.arithmetic -
      before.settledSpent.arithmetic
    );
  };
  const cold = measure(first, view);
  const warm = measure(first, view);
  // Each of two rows takes two dot products (multiply/add each), two
  // negations and one addition in a one-coordinate model.
  assert.equal(cold - warm, 14);
  const separate = setup(1, singleton());
  const separateView = viewOf(separate);
  assert.equal(measure(separate, separateView), cold);
  const second = affineFeasibility(view);
  assert.equal(second.kind, "point-candidate");
  function classify() {
    const before = first.budget.snapshot();
    const fixed = affineFixedness(second, 0);
    assert.equal(fixed.result.kind, "bounded-fixed-candidate");
    provesBound(fixed.result.lower, [-1n], -1n);
    provesBound(fixed.result.upper, [1n], 1n);
    fixed.result.release();
    return (
      first.budget.snapshot().settledSpent.arithmetic -
      before.settledSpent.arithmetic
    );
  }
  assert.equal(classify(), classify());
  second.release();
  view.release();
  assert.deepEqual(affineFeasibility(view), { kind: "closed" });
  assert.equal(first.budget.snapshot().storage.live, 0);
  separateView.release();
});

test("resource exhaustion during cold projection leaves no retained partial projection", () => {
  const fixture = setup(1, singleton());
  const view = viewOf(fixture);
  const limit = fixture.budget.snapshot().available.arithmetic;
  assert.equal(fixture.budget.arithmetic(0, 0n, limit - 1).kind, "allowed");
  const before = fixture.budget.snapshot();
  assert.deepEqual(affineFeasibility(view), {
    kind: "exhausted",
    resource: "arithmetic",
  });
  const after = fixture.budget.snapshot();
  assert.equal(after.storage.live, before.storage.live);
  assert.equal(
    after.settledSpent.arithmetic,
    before.settledSpent.arithmetic + 1,
  );
  view.release();
});

test("disposing one view does not change another scope in the same invocation", () => {
  const fixture = setup(1, singleton());
  const view = viewOf(fixture);
  const first = affineFeasibility(view);
  assert.equal(first.kind, "point-candidate");
  const localScope = createScope(fixture.scope.model, fixture.scope.domain, {
    occurrences: [row("local", [1n], 0n, "le")],
    formula: atom("local"),
  });
  const branch = reduceAffine(localScope, fixture.budget);
  assert.equal(branch.kind, "view");
  const contradiction = affineFeasibility(branch.view);
  assert.equal(contradiction.kind, "linear-candidate");
  provesContradiction(contradiction.terms, 1);
  contradiction.release();
  branch.view.release();
  assert.deepEqual(affineFeasibility(branch.view), { kind: "closed" });
  const repeated = affineFeasibility(view);
  assert.equal(repeated.kind, "point-candidate");
  assert.deepEqual(repeated.point, first.point);
  first.release();
  repeated.release();
  view.release();
  assert.equal(fixture.budget.snapshot().storage.live, 0);
});

function observedSetup(facts = singleton()) {
  let observer = () => false;
  const fixture = setup(1, facts, {
    signal: {
      get aborted() {
        return observer();
      },
    },
  });
  return {
    ...fixture,
    view: viewOf(fixture),
    observe(next: typeof observer) {
      observer = next;
    },
  };
}

function feasibilityPoint(view: ReturnType<typeof viewOf>) {
  const result = affineFeasibility(view);
  assert.equal(result.kind, "point-candidate");
  return result;
}

test.each([false, true])(
  "release during scratch admission unwinds cold or warm feasibility (%s)",
  (warm) => {
    const { view, budget, observe } = observedSetup();
    if (warm) feasibilityPoint(view).release();
    const prior = budget.snapshot();
    let polls = 0;
    let storageAtRelease = -1;
    observe(() => {
      if (++polls === 4) {
        view.release();
        view.release();
        storageAtRelease = budget.snapshot().storage.live;
      }
      return false;
    });
    assert.deepEqual(affineFeasibility(view), { kind: "closed" });
    assert.equal(polls, 4);
    assert.ok(storageAtRelease >= prior.storage.live);
    assert.equal(budget.snapshot().storage.live, 0);
    assert.equal(
      budget.snapshot().settledSpent.arithmetic,
      prior.settledSpent.arithmetic,
    );
    assert.ok(
      budget.snapshot().settledSpent.allocatedSlots >=
        prior.settledSpent.allocatedSlots,
    );
  },
);

test.each(["feasible", "equalities", "bounds", "contradiction"] as const)(
  "disposal in the final candidate allocation prevents publication (%s)",
  (mode) => {
    const facts =
      mode === "equalities"
        ? [row("fixed", [1n], 1n)]
        : mode === "contradiction"
          ? [row("low", [-1n], -2n, "le"), row("high", [1n], 1n, "le")]
          : singleton();
    const reference = observedSetup(facts);
    if (mode === "feasible") feasibilityPoint(reference.view).release();
    const baseline =
      mode === "equalities" || mode === "bounds"
        ? feasibilityPoint(reference.view)
        : undefined;
    let total = 0;
    reference.observe(() => {
      total++;
      return false;
    });
    const valid = baseline
      ? affineFixedness(baseline, 0).result
      : affineFeasibility(reference.view);
    assert.ok("release" in valid);
    valid.release();
    baseline?.release();
    reference.view.release();

    const { view, budget, observe } = observedSetup(facts);
    if (mode === "feasible") feasibilityPoint(view).release();
    const prior = baseline ? feasibilityPoint(view) : undefined;
    let polls = 0;
    let liveAtDisposal = 0;
    observe(() => {
      if (++polls === total) {
        view.release();
        liveAtDisposal = budget.snapshot().storage.live;
      }
      return false;
    });
    const output = prior ? affineFixedness(prior, 0) : affineFeasibility(view);
    if ("witness" in output) {
      assert.equal(output.witness, prior);
      assert.deepEqual(output.witness.point, [q(1n)]);
    }
    assert.deepEqual("result" in output ? output.result : output, {
      kind: "closed",
    });
    assert.equal(polls, total);
    assert.ok(liveAtDisposal > budget.snapshot().storage.live);
    assert.equal(budget.snapshot().storage.live, prior ? 3 : 0);
    prior?.release();
    view.release();
    assert.equal(budget.snapshot().storage.live, 0);
  },
);

test.each(["cancel", "close", "throw"] as const)(
  "disposal plus %s preserves the strongest interruption and settles leases",
  (mode) => {
    const { view, budget, control, observe } = observedSetup();
    const prior = feasibilityPoint(view);
    const spent = budget.snapshot().settledSpent.arithmetic;
    let polls = 0;
    observe(() => {
      if (++polls !== 4) return false;
      view.release();
      if (mode === "throw") throw new Error("observer failed");
      if (mode === "close") budget.finish();
      if (mode === "cancel") control.cancel();
      return false;
    });
    const result = affineFixedness(prior, 0);
    assert.equal(result.witness, prior);
    assert.equal(
      result.result.kind,
      mode === "throw"
        ? "execution-error"
        : mode === "close"
          ? "closed"
          : "cancelled",
    );
    assert.ok(budget.snapshot().settledSpent.arithmetic >= spent);
    prior.release();
    assert.equal(budget.snapshot().storage.live, 0);
  },
);

test("releasing a borrowed witness defers its lease without disposing the view", () => {
  const { view, budget, observe } = observedSetup();
  const witness = feasibilityPoint(view);
  const live = budget.snapshot().storage.live;
  let observedLive = 0;
  observe(() => {
    witness.release();
    observedLive = budget.snapshot().storage.live;
    return false;
  });
  assert.deepEqual(affineFixedness(witness, 0), {
    witness,
    result: { kind: "closed" },
  });
  assert.equal(observedLive, live);
  assert.equal(budget.snapshot().storage.live, live - 3);
  observe(() => false);
  feasibilityPoint(view).release();
  view.release();
  assert.equal(budget.snapshot().storage.live, 0);
});

test("issued disposed handles return closed but structurally copied handles throw", () => {
  const { view, budget } = observedSetup();
  const witness = feasibilityPoint(view);
  assert.throws(() => affineFeasibility({ ...view }), /issued affine view/);
  assert.throws(
    () => affineFixedness({ ...witness }, 0),
    /issued affine witness/,
  );
  witness.release();
  view.release();
  const spent = budget.snapshot().settledSpent;
  assert.deepEqual(affineFeasibility(view), { kind: "closed" });
  assert.deepEqual(affineFixedness(witness, 0).result, { kind: "closed" });
  assert.deepEqual(budget.snapshot().settledSpent, spent);
});
