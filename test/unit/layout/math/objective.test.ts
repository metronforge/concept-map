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
  objectiveEvidenceState,
  verifyObjectiveAttainment,
  verifyObjectiveLower,
  verifyObjectivePoint,
} from "../../../../src/layout/math/objective-verifier.js";
import { walkBranches } from "../../../../src/layout/math/logical-walk.js";
import { inspectClaim } from "../../../../src/layout/math/proof.js";
import {
  createScope,
  originalDomain,
  retainedBranchSlots,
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

function budget(
  arithmetic = 100000,
  control = createInvocation(),
  storage = 10000,
) {
  return createBudget(
    {
      maxBits: 1024,
      maxDimension: 100,
      storage,
      counters: {
        work: 100000,
        arithmetic,
        allocatedSlots: 100000,
        booleanNodes: 2000,
        proofSteps: 1000,
        admissionSteps: 1000,
        branchVisits: 1000,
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
  assert.deepEqual(affineMinimum(seed, request).outcome, {
    kind: "unsupported",
    reason: "unbounded-without-certificate",
  });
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

test("paid score evidence keeps its membership derivation after the component releases", () => {
  const scope = setup(mixed);
  const expected = expectAffineMinimum(scope, objective);
  const work = budget();
  const result = verifyObjectivePoint(
    expected,
    {
      expected,
      point: [q(5n), q(1n)],
      score: q(29n, 2n),
    },
    work,
  );
  assert.equal(result.membership?.kind, "checked");
  assert.equal(result.score.kind, "checked");
  result.membership.claim.release();
  assert.ok(work.snapshot().storage.live > 0);
  const evidence = inspectObjectiveClaim(result.score.claim);
  assert.equal(evidence?.kind, "score");
  assert.equal(evidence.membership.expected.scope, scope);
  assert.deepEqual(evidence.membership.evidence.point, [q(5n), q(1n)]);
  assert.deepEqual(
    evidence.membership.evidence.premises,
    scope.model.ledger.occurrences,
  );
  assert.equal(work.snapshot().storage.live, 7);
  result.score.claim.release();
  assert.equal(work.snapshot().storage.live, 0);
});

test("attainment owns both complete derivations after every component releases", () => {
  const scope = setup(mixed);
  const expected = expectAffineMinimum(scope, objective);
  const work = budget();
  const seed = incumbent(scope, work);
  const { outcome } = affineMinimum(seed, expected);
  assert.equal(outcome.kind, "minimum-candidate");
  const point = verifyObjectivePoint(expected, outcome, work);
  const lower = verifyObjectiveLower(expected, outcome, work);
  assert.equal(point.score.kind, "checked");
  assert.equal(lower.kind, "checked");
  const result = verifyObjectiveAttainment(
    expected,
    point.score.claim,
    lower.claim,
    work,
  );
  assert.equal(result.kind, "checked");
  lower.claim.release();
  releasePrimal(point);
  outcome.release();
  seed.release();
  seed.view.release();
  assert.ok(work.snapshot().storage.live > 0);
  const evidence = inspectObjectiveClaim(result.claim);
  assert.equal(evidence?.kind, "attainment");
  assert.equal(evidence.score.membership.expected.scope, scope);
  assert.deepEqual(
    evidence.score.membership.evidence.premises,
    scope.model.ledger.occurrences,
  );
  assert.ok(evidence.lower.proof.terms.length >= 2);
  assert.deepEqual(evidence.score.value, evidence.lower.value);
  result.claim.release();
  assert.equal(work.snapshot().storage.live, 0);
});

function checkedPrimalAndBound(scope = setup(mixed), work = budget()) {
  const expected = expectAffineMinimum(scope, objective);
  const [shift, left] = scope.model.ledger.occurrences;
  const raw = {
    expected,
    point: [q(5n), q(1n)],
    score: q(29n, 2n),
    lower: q(29n, 2n),
    terms: [
      { occurrence: shift, weight: q(-3n) },
      { occurrence: left, weight: q(5n) },
    ],
  };
  const point = verifyObjectivePoint(expected, raw, work);
  const lower = verifyObjectiveLower(expected, raw, work);
  assert.equal(point.score.kind, "checked");
  assert.equal(lower.kind, "checked");
  return {
    expected,
    point,
    score: point.score.claim,
    lower: lower.claim,
    work,
  };
}

test("separately paid attainment survives closing its components and expires on its own close", () => {
  const { expected, score, lower, work } = checkedPrimalAndBound();
  const destination = budget();
  const result = verifyObjectiveAttainment(expected, score, lower, destination);
  assert.equal(result.kind, "checked");
  assert.equal(destination.snapshot().storage.live, 13);
  work.finish();
  assert.equal(inspectObjectiveClaim(score), undefined);
  assert.equal(inspectObjectiveClaim(lower), undefined);
  const evidence = inspectObjectiveClaim(result.claim);
  assert.equal(evidence?.kind, "attainment");
  assert.equal(evidence.score.membership.expected.scope, expected.scope);
  assert.equal(evidence.lower.proof.terms.length, 2);
  destination.finish();
  assert.deepEqual(objectiveEvidenceState(result.claim), {
    kind: "unavailable",
    reason: "budget-closed",
  });
  assert.equal(
    verifyObjectiveAttainment(expected, score, lower, budget()).kind,
    "rejected",
  );
});

test("repeated attainment release is idempotent and does not refund spent work", () => {
  const { expected, score, lower, point, work } = checkedPrimalAndBound();
  const before = work.snapshot().storage.live;
  const result = verifyObjectiveAttainment(expected, score, lower, work);
  assert.equal(result.kind, "checked");
  const spent = work.snapshot().settledSpent;
  assert.equal(result.claim.release(), true);
  assert.equal(result.claim.release(), false);
  assert.deepEqual(objectiveEvidenceState(result.claim), {
    kind: "unavailable",
    reason: "released",
  });
  assert.equal(work.snapshot().storage.live, before);
  assert.deepEqual(work.snapshot().settledSpent, spent);
  lower.release();
  releasePrimal(point);
});

test("exhaustion rejects partial retention while proofs stay in their original budget", () => {
  const { expected, score, lower, point } = checkedPrimalAndBound();
  const destination = budget(100000, createInvocation(), 12);
  assert.deepEqual(
    verifyObjectiveAttainment(expected, score, lower, destination),
    { kind: "unresolved", reason: "exhausted", resource: "storage" },
  );
  assert.equal(destination.snapshot().storage.live, 0);
  assert.ok(inspectObjectiveClaim(score));
  assert.ok(inspectObjectiveClaim(lower));
  lower.release();
  releasePrimal(point);
});

test.each(["cancel", "close", "close-source"] as const)(
  "interrupted ownership admission (%s) never issues a receipt",
  (mode) => {
    const { expected, score, lower, point, work } = checkedPrimalAndBound();
    let observer = () => false;
    const control = createInvocation({
      get aborted() {
        return observer();
      },
    });
    const destination = budget(100000, control);
    let count = 0;
    observer = () => {
      if (++count === 3) {
        if (mode === "cancel") control.cancel();
        if (mode === "close") destination.finish();
        if (mode === "close-source") work.finish();
      }
      return false;
    };
    const result = verifyObjectiveAttainment(
      expected,
      score,
      lower,
      destination,
    );
    if (mode === "close-source") {
      assert.deepEqual(result, { kind: "rejected" });
      assert.equal(inspectObjectiveClaim(score), undefined);
    } else {
      assert.deepEqual(result, {
        kind: "unresolved",
        reason: mode === "cancel" ? "cancelled" : "closed",
      });
      assert.ok(inspectObjectiveClaim(score));
      assert.ok(inspectObjectiveClaim(lower));
    }
    assert.equal(destination.snapshot().storage.live, 0);
    lower.release();
    releasePrimal(point);
  },
);

test("attainment pays for branch ancestry and preserves its exact scope after walk disposal", () => {
  const simple = setup(mixed);
  const { space } = simple.model;
  const model = createModel({
    space,
    revisionLabel: "branch-model",
    measurement: "fit",
    occurrences: mixed,
    groups: [
      { id: "shift", formula: { kind: "atom", occurrence: "shift" } },
      { id: "left", formula: { kind: "atom", occurrence: "left" } },
      { id: "right", formula: { kind: "atom", occurrence: "right" } },
      {
        id: "choose",
        formula: {
          kind: "and",
          children: [
            { kind: "or", children: [{ kind: "true" }, { kind: "false" }] },
            { kind: "or", children: [{ kind: "true" }, { kind: "false" }] },
          ],
        },
      },
    ],
  });
  const parent = createScope(model, simple.domain);
  const walkBudget = budget();
  const walk = walkBranches(parent, walkBudget);
  const leaf = walk.next();
  assert.equal(leaf.done, false);
  const scope = leaf.value.scope;
  assert.equal(retainedBranchSlots(scope), 8);
  const { expected, score, lower, point, work } = checkedPrimalAndBound(scope);
  const destination = budget();
  const attained = verifyObjectiveAttainment(
    expected,
    score,
    lower,
    destination,
  );
  assert.equal(attained.kind, "checked");
  assert.equal(destination.snapshot().storage.live, 21);
  walk.return();
  assert.equal(walkBudget.snapshot().storage.live, 0);
  work.finish();
  const evidence = inspectObjectiveClaim(attained.claim);
  assert.equal(evidence?.kind, "attainment");
  assert.equal(evidence.score.membership.expected.scope, scope);
  assert.equal(attained.claim.expected.scope, scope);
  assert.notEqual(attained.claim.expected.scope, parent);
  attained.claim.release();
  lower.release();
  releasePrimal(point);
  assert.equal(destination.snapshot().storage.live, 0);
});

test("infeasibility and a half-tick rational optimum do not become unsupported attainments", () => {
  const work = budget();
  const infeasible = setup([
    row("upper", [1n, 0n], 0n, "le"),
    row("lower", [-1n, 0n], -1n, "le"),
  ]);
  const missing = expectAffineMinimum(infeasible, objective);
  const view = reduceAffine(infeasible, work);
  assert.equal(view.kind, "view");
  const contradiction = affineFeasibility(view.view);
  assert.equal(contradiction.kind, "linear-candidate");
  assert.equal(
    verifyObjectivePoint(
      missing,
      { expected: missing, point: [q(0n), q(0n)], score: q(1n, 2n) },
      work,
    ).score.kind,
    "rejected",
  );
  contradiction.release();
  view.view.release();
  const half = [row("half", [2n, 0n], 1n)];
  const rational = setup(half);
  const expected = expectAffineMinimum(rational, {
    ...objective,
    coefficients: [q(1n), q(0n)],
    offset: q(0n),
  });
  const seed = incumbent(rational, work);
  const { outcome } = affineMinimum(seed, expected);
  assert.equal(outcome.kind, "minimum-candidate");
  assert.deepEqual(outcome.point[0], q(1n, 2n));
  const primal = verifyObjectivePoint(expected, outcome, work);
  const lower = verifyObjectiveLower(expected, outcome, work);
  assert.equal(primal.score.kind, "checked");
  assert.equal(lower.kind, "checked");
  const attained = verifyObjectiveAttainment(
    expected,
    primal.score.claim,
    lower.claim,
    work,
  );
  assert.equal(attained.kind, "checked");
  const grid = setup(half, true);
  const gridRequest = expectAffineMinimum(grid, {
    ...objective,
    coefficients: [q(1n), q(0n)],
    offset: q(0n),
  });
  const gridSeed = incumbent(grid, work);
  assert.deepEqual(affineMinimum(gridSeed, gridRequest).outcome, {
    kind: "unsupported",
    reason: "grid",
  });
  assert.equal(
    verifyObjectivePoint(
      gridRequest,
      { ...outcome, expected: gridRequest },
      work,
    ).score.kind,
    "unresolved",
  );
  attained.claim.release();
  lower.claim.release();
  releasePrimal(primal);
  gridSeed.release();
  gridSeed.view.release();
  outcome.release();
  seed.release();
  seed.view.release();
  assert.equal(work.snapshot().storage.live, 0);
});

test("rewriting the expected header cannot justify another objective offset or coefficient", () => {
  const scope = setup(mixed);
  const original = expectAffineMinimum(scope, objective);
  const work = budget();
  const seed = incumbent(scope, work);
  const { outcome } = affineMinimum(seed, original);
  assert.equal(outcome.kind, "minimum-candidate");
  for (const changes of [
    { offset: q(-1n) },
    { coefficients: [q(4n), q(-1n)] },
  ]) {
    const expected = expectAffineMinimum(scope, { ...objective, ...changes });
    const modified = { ...outcome, expected };
    const primal = verifyObjectivePoint(expected, modified, work);
    assert.equal(primal.score.kind, "rejected");
    assert.equal(primal.membership?.kind, "checked");
    assert.equal(
      verifyObjectiveLower(expected, modified, work).kind,
      "rejected",
    );
    releasePrimal(primal);
  }
  outcome.release();
  seed.release();
  seed.view.release();
});
