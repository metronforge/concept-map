import assert from "node:assert/strict";
import { test } from "vitest";
import { affineFeasibility } from "../../../../src/layout/math/affine-feasibility.js";
import { affineMinimum } from "../../../../src/layout/math/affine-objective.js";
import { reduceAffine } from "../../../../src/layout/math/affine-reduction.js";
import { createBudget } from "../../../../src/layout/math/budget.js";
import { createInvocation } from "../../../../src/layout/math/invocation.js";
import { createModel } from "../../../../src/layout/math/ledger.js";
import { expectAffineMinimum } from "../../../../src/layout/math/objective-context.js";
import {
  inspectObjectiveClaim,
  verifyObjectiveAttainment,
  verifyObjectiveLower,
  verifyObjectivePoint,
} from "../../../../src/layout/math/objective-verifier.js";
import { inspectClaim } from "../../../../src/layout/math/proof.js";
import {
  createScope,
  originalDomain,
} from "../../../../src/layout/math/scope.js";
import { coordinateSpace } from "../../../../src/layout/math/values.js";

const q = (numerator: bigint, denominator = 1n) => ({ numerator, denominator });
const row = (id: string, vector: bigint[], bound: bigint, relation = "eq") => ({
  id,
  origin: id,
  row: { coefficients: vector.map((n) => q(n)), bound: q(bound), relation },
});
const mixed = [
  row("shift", [1n, -2n], 3n),
  row("left", [0n, -1n], -1n, "le"),
  row("right", [0n, 1n], 4n, "le"),
];

function setup(occurrences = mixed, grid = false) {
  const space = coordinateSpace({
    id: "two",
    frame: "origin",
    coordinates: [
      { id: "x", unit: "tick" },
      { id: "y", unit: "tick" },
    ],
  });
  const model = createModel({
    space,
    revisionLabel: "source",
    measurement: "fit",
    occurrences,
    groups: occurrences.map(({ id }) => ({
      id,
      formula: { kind: "atom", occurrence: id },
    })),
  });
  const domain = originalDomain(
    space,
    grid ? { kind: "grid", step: q(1n) } : { kind: "rational" },
  );
  return createScope(model, domain);
}

function budget(arithmetic = 100000, control = createInvocation()) {
  return createBudget(
    {
      maxBits: 1024,
      maxDimension: 100,
      storage: 10000,
      counters: {
        work: 100000,
        arithmetic,
        allocatedSlots: 100000,
        booleanNodes: 2000,
        proofSteps: 1000,
        admissionSteps: 1000,
      },
    },
    control.invocation,
  );
}

function incumbent(
  scope: ReturnType<typeof setup>,
  work: ReturnType<typeof budget>,
) {
  const reduction = reduceAffine(scope, work);
  assert.equal(reduction.kind, "view");
  const result = affineFeasibility(reduction.view);
  assert.equal(result.kind, "point-candidate");
  return result;
}

const objective = {
  coefficients: [q(3n), q(-1n)],
  offset: q(1n, 2n),
  unit: "cost",
  policy: "fixture",
  stage: "primary",
};
const releasePrimal = (primal: ReturnType<typeof verifyObjectivePoint>) => {
  if (primal.membership?.kind === "checked") primal.membership.claim.release();
  if (primal.score.kind === "checked") primal.score.claim.release();
};

test("lifted simplex bounds and primal attainment are checked in original coordinates", () => {
  // x=3+2y, so 3x-y+1/2=19/2+5y; minimum y=1 gives 29/2.
  const scope = setup();
  const expected = expectAffineMinimum(scope, objective);
  const work = budget();
  const seed = incumbent(scope, work);
  const { incumbent: retained, outcome } = affineMinimum(seed, expected);
  assert.equal(retained, seed);
  assert.equal(outcome.kind, "minimum-candidate");
  assert.deepEqual(outcome.point, [q(5n), q(1n)]);
  assert.deepEqual(outcome.lower, q(29n, 2n));
  const primal = verifyObjectivePoint(expected, outcome, work);
  const bound = verifyObjectiveLower(expected, outcome, work);
  assert.equal(primal.score.kind, "checked");
  assert.equal(bound.kind, "checked");
  assert.deepEqual(
    inspectObjectiveClaim(primal.score.claim)?.value,
    q(29n, 2n),
  );
  const attained = verifyObjectiveAttainment(
    expected,
    primal.score.claim,
    bound.claim,
    work,
  );
  assert.equal(attained.kind, "checked");
  assert.deepEqual(inspectObjectiveClaim(attained.claim)?.point, [
    q(5n),
    q(1n),
  ]);
  attained.claim.release();
  assert.equal(inspectObjectiveClaim(attained.claim), undefined);
  bound.claim.release();
  releasePrimal(primal);
  outcome.release();
  seed.release();
  seed.view.release();
  assert.equal(work.snapshot().storage.live, 0);
});

test("tampered point, score, weight, stage and row identity cannot certify attainment", () => {
  const scope = setup();
  const expected = expectAffineMinimum(scope, objective);
  const [shift, left] = scope.model.ledger.occurrences;
  const terms = [
    { occurrence: shift, weight: q(-3n) },
    { occurrence: left, weight: q(5n) },
  ];
  const exact = {
    expected,
    terms,
    lower: q(29n, 2n),
    score: q(29n, 2n),
    point: [q(5n), q(1n)],
  };
  const work = budget();
  const bound = verifyObjectiveLower(expected, exact, work);
  assert.equal(bound.kind, "checked");
  const wrongPoint = verifyObjectivePoint(
    expected,
    { ...exact, point: [q(2n), q(1n)] },
    work,
  );
  assert.equal(wrongPoint.membership?.kind, "rejected");
  const wrongScore = verifyObjectivePoint(
    expected,
    { ...exact, score: q(1n) },
    work,
  );
  assert.equal(wrongScore.score.kind, "rejected");
  assert.equal(wrongScore.membership?.kind, "checked");
  for (const submitted of [
    { ...exact, lower: q(15n) },
    { ...exact, terms: terms.slice(0, 1) },
    { ...exact, terms: [terms[0], { occurrence: left, weight: q(-5n) }] },
    {
      ...exact,
      terms: [{ occurrence: { ...shift }, weight: q(-3n) }, terms[1]],
    },
  ])
    assert.equal(
      verifyObjectiveLower(expected, submitted, work).kind,
      "rejected",
    );
  const later = expectAffineMinimum(scope, {
    ...objective,
    stage: "secondary",
  });
  assert.equal(verifyObjectiveLower(later, exact, work).kind, "rejected");
  assert.equal(
    verifyObjectiveLower(expectAffineMinimum(setup(), objective), exact, work)
      .kind,
    "rejected",
  );
  const primal = verifyObjectivePoint(expected, exact, work);
  assert.equal(primal.score.kind, "checked");
  assert.equal(
    verifyObjectiveAttainment(later, primal.score.claim, bound.claim, work)
      .kind,
    "rejected",
  );
  assert.equal(
    verifyObjectiveAttainment(
      expected,
      { ...primal.score.claim },
      bound.claim,
      work,
    ).kind,
    "rejected",
  );
  bound.claim.release();
  releasePrimal(primal);
  releasePrimal(wrongScore);
});

test("a weaker valid lower bound does not certify a tied optimum, or any attainment", () => {
  const scope = setup([row("left", [-1n, 0n], -1n, "le")]);
  const expected = expectAffineMinimum(scope, {
    ...objective,
    coefficients: [q(1n), q(0n)],
    offset: q(0n),
  });
  const work = budget();
  const evidence = {
    expected,
    terms: [{ occurrence: scope.model.ledger.occurrences[0], weight: q(1n) }],
  };
  const weaker = verifyObjectiveLower(
    expected,
    { ...evidence, lower: q(0n) },
    work,
  );
  const lower = verifyObjectiveLower(
    expected,
    { ...evidence, lower: q(1n) },
    work,
  );
  assert.equal(weaker.kind, "checked");
  assert.equal(lower.kind, "checked");
  for (const y of [-5n, 8n]) {
    const point = verifyObjectivePoint(
      expected,
      { ...evidence, point: [q(1n), q(y)], score: q(1n) },
      work,
    );
    assert.equal(point.score.kind, "checked");
    assert.equal(
      verifyObjectiveAttainment(expected, point.score.claim, weaker.claim, work)
        .kind,
      "rejected",
    );
    const result = verifyObjectiveAttainment(
      expected,
      point.score.claim,
      lower.claim,
      work,
    );
    assert.equal(result.kind, "checked");
    assert.equal(result.claim.kind, "attainment");
    assert.deepEqual(inspectObjectiveClaim(result.claim)?.point, [q(1n), q(y)]);
    result.claim.release();
    releasePrimal(point);
  }
  lower.claim.release();
  weaker.claim.release();
});

test("incomplete objectives retain the feasible candidate without unproved optimum", () => {
  const scope = setup([]);
  const request = expectAffineMinimum(scope, objective);
  const work = budget();
  const seed = incumbent(scope, work);
  assert.equal(affineMinimum(seed, request).outcome.kind, "unsupported");
  const remaining = work.snapshot().available.arithmetic;
  assert.equal(work.arithmetic(0, 0n, remaining).kind, "allowed");
  const stopped = affineMinimum(seed, request);
  assert.deepEqual(stopped.outcome, {
    kind: "exhausted",
    resource: "arithmetic",
  });
  assert.equal(stopped.incumbent, seed);
  seed.release();
  seed.view.release();
  const grid = setup(mixed, true);
  const gridRequest = expectAffineMinimum(grid, objective);
  const gridBudget = budget();
  const gridSeed = incumbent(grid, gridBudget);
  assert.equal(gridSeed.domain, "rational-relaxation");
  assert.deepEqual(affineMinimum(gridSeed, gridRequest).outcome, {
    kind: "unsupported",
    reason: "grid",
  });
  assert.equal(
    verifyObjectiveLower(gridRequest, { expected: gridRequest }, gridBudget)
      .kind,
    "unresolved",
  );
  gridSeed.release();
  gridSeed.view.release();
});

test("a score reached after P membership may exhaust without erasing checked feasibility", () => {
  const scope = setup(mixed);
  const expected = expectAffineMinimum(scope, objective);
  const raw = { expected, point: [q(5n), q(1n)], score: q(29n, 2n) };
  const full = budget();
  const verified = verifyObjectivePoint(expected, raw, full);
  assert.equal(verified.score.kind, "checked");
  const needed = full.snapshot().settledSpent.arithmetic;
  releasePrimal(verified);
  const limited = budget(needed - 1);
  const result = verifyObjectivePoint(expected, raw, limited);
  assert.equal(result.membership?.kind, "checked");
  assert.equal(result.score.kind, "unresolved");
  assert.equal(inspectClaim(result.membership.claim)?.kind, "member");
  releasePrimal(result);
  assert.equal(limited.snapshot().storage.live, 0);
});

test("a local bound cannot leave its branch despite a rewritten request header", () => {
  const base = setup([row("minimum", [-1n, 0n], 0n, "le")]);
  const local = row("branch", [-1n, 0n], -1n, "le");
  const scoped = createScope(base.model, base.domain, {
    occurrences: [local],
    formula: { kind: "atom", occurrence: local.id },
  });
  assert.equal(scoped.branch.kind, "atom");
  const objectiveX = {
    ...objective,
    coefficients: [q(1n), q(0n)],
    offset: q(0n),
  };
  const expected = expectAffineMinimum(scoped, objectiveX);
  const global = expectAffineMinimum(base, objectiveX);
  const proof = {
    expected,
    lower: q(1n),
    terms: [{ occurrence: scoped.branch.occurrence, weight: q(1n) }],
  };
  const work = budget();
  const checked = verifyObjectiveLower(expected, proof, work);
  assert.equal(checked.kind, "checked");
  assert.equal(
    verifyObjectiveLower(global, { ...proof, expected: global }, work).kind,
    "rejected",
  );
  const primal = verifyObjectivePoint(
    global,
    { expected: global, point: [q(0n), q(0n)], score: q(0n) },
    work,
  );
  assert.equal(primal.score.kind, "checked");
  const scored = primal.score.claim;
  assert.equal(
    verifyObjectiveAttainment(global, scored, checked.claim, work).kind,
    "rejected",
  );
  checked.claim.release();
  releasePrimal(primal);
});

test("a zero-coefficient score verifies an offset with no lower-bound premises", () => {
  const scope = setup([]);
  const expected = expectAffineMinimum(scope, {
    ...objective,
    coefficients: [q(0n), q(0n)],
    offset: q(-7n, 3n),
  });
  const work = budget();
  const seed = incumbent(scope, work);
  const { outcome } = affineMinimum(seed, expected);
  assert.equal(outcome.kind, "minimum-candidate");
  assert.deepEqual(outcome.score, q(-7n, 3n));
  assert.deepEqual(outcome.terms, []);
  const point = verifyObjectivePoint(expected, outcome, work);
  const lower = verifyObjectiveLower(expected, outcome, work);
  assert.equal(point.score.kind, "checked");
  assert.equal(lower.kind, "checked");
  const checked = verifyObjectiveAttainment(
    expected,
    point.score.claim,
    lower.claim,
    work,
  );
  assert.equal(checked.kind, "checked");
  assert.deepEqual(inspectObjectiveClaim(checked.claim)?.value, q(-7n, 3n));
  work.finish();
  assert.equal(inspectObjectiveClaim(checked.claim), undefined);
  checked.claim.release();
  lower.claim.release();
  releasePrimal(point);
  outcome.release();
  seed.release();
  seed.view.release();
  assert.equal(work.snapshot().storage.live, 0);
});

test.each(["cancel", "close"] as const)(
  "a score descriptor interrupted by %s keeps live or historical membership accurately",
  (mode) => {
    const scope = setup(mixed);
    const expected = expectAffineMinimum(scope, objective);
    const control = createInvocation();
    const work = budget(100000, control);
    const submission = new Proxy(
      {
        expected,
        point: [q(5n), q(1n)],
        score: q(29n, 2n),
      },
      {
        getOwnPropertyDescriptor(target, key) {
          if (key === "score")
            mode === "close" ? work.finish() : control.cancel();
          return Reflect.getOwnPropertyDescriptor(target, key);
        },
      },
    );
    const result = verifyObjectivePoint(expected, submission, work);
    assert.deepEqual(result.score, {
      kind: "unresolved",
      reason: mode === "close" ? "closed" : "cancelled",
    });
    if (mode === "close") {
      assert.equal(result.membership?.kind, "historical");
      assert.equal(result.membership.evidence, "budget-closed");
      assert.equal(result.membership.expected.scope, scope);
      assert.equal(result.membership.expected.proposition, "nonempty");
    } else {
      assert.equal(result.membership?.kind, "checked");
      assert.equal(inspectClaim(result.membership.claim)?.kind, "member");
      releasePrimal(result);
    }
    assert.equal(work.snapshot().storage.live, 0);
  },
);
