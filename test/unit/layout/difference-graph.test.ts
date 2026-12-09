import assert from "node:assert/strict";
import { test } from "vitest";
import { proposeFixedDifference } from "../../../src/layout/difference/fixed.js";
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

function fixture(
  rows: ReturnType<typeof row>[],
  disjunctive = false,
  context = space,
) {
  const model = createModel({
    space: context,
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
    originalDomain(context, { kind: "grid", step: q(1n) }),
  );
}

function work(units = 10000, maxBits = 128) {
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
      maxBits,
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

test("anchor order, signs and redundancy preserve the original grid point", () => {
  // -3x=9 and 2y=10 fix (-3,5). The leading inequality is tight.
  const gap = row("gap", [2n, -2n], -16n, "le");
  const x = row("x", [-3n, 0n], 9n);
  const y = row("y", [0n, 2n], 10n);
  const redundant = row("redundant-x", [1n, 0n], -3n);
  for (const input of [
    [gap, x, y, redundant],
    [redundant, y, x, gap],
  ]) {
    const scope = fixture(input);
    const { budget, owner } = work();
    const candidate = proposeFixedDifference(scope, budget, owner);
    assert.equal(candidate?.proposition, "nonempty");
    assert.deepEqual(candidate.proof.point, [q(-3n), q(5n)]);
    const verified = verify(
      expectProof(scope, "nonempty"),
      candidate.proof,
      budget,
    );
    assert.equal(verified.kind, "checked");
    verified.claim.release();
    candidate.release();
    owner.release();
    assert.equal(budget.snapshot().storage.live, 0);
  }
});

test("a false equality reverses its weight and still eliminates both anchored coordinates", () => {
  // x-y=-8 but x-y=-7 is required. -(x-y)=7, x=-3 and -y=-5
  // sum to 0 <= -1; the submitted inequality cannot use this sign.
  const x = row("x", [-3n, 0n], 9n);
  const y = row("y", [0n, 2n], 10n);
  const relation = row("relation", [1n, -1n], -7n);
  const scope = fixture([x, y, relation]);
  const { budget, owner } = work();
  const candidate = proposeFixedDifference(scope, budget, owner);
  assert.equal(candidate?.proposition, "empty");
  assert.deepEqual(
    candidate.proof.terms.map(({ occurrence, weight }) => [
      occurrence.id,
      weight,
    ]),
    [
      ["relation", q(-1n)],
      ["x", q(-1n, 3n)],
      ["y", q(-1n, 2n)],
    ],
  );
  const expected = expectProof(scope, "empty");
  const result = verify(expected, candidate.proof, budget);
  assert.equal(result.kind, "checked");
  assert.equal(
    verify(
      expected,
      { ...candidate.proof, terms: candidate.proof.terms.slice(0, 2) },
      budget,
    ).kind,
    "rejected",
  );
  result.claim.release();
  candidate.release();
  owner.release();
});

test("unanchored, nonconjunctive and fractional models cannot use direct determination", () => {
  for (const scope of [
    fixture([row("x", [1n, 0n], -3n), row("link", [1n, -1n], 0n)]),
    fixture([row("x", [1n, 0n], -3n), row("y", [0n, 1n], 0n)], true),
    fixture([row("x", [2n, 0n], 1n), row("y", [0n, 1n], 0n)]),
  ]) {
    const { budget, owner } = work();
    assert.equal(proposeFixedDifference(scope, budget, owner), undefined);
    owner.release();
  }
});

test("the genuine difference search still finds an unanchored point", () => {
  const scope = fixture([
    row("x", [1n, 0n], -3n),
    row("relative-y", [-1n, 1n], -2n, "le"),
  ]);
  const { budget, owner } = work();
  assert.equal(proposeFixedDifference(scope, budget, owner), undefined);
  const proposal = proposeDifference(scope, budget, owner);
  assert.equal(proposal?.proposition, "nonempty");
  assert.deepEqual(proposal.proof.point, [q(-3n), q(-5n)]);
  const checked = verify(
    expectProof(scope, "nonempty"),
    proposal.proof,
    budget,
  );
  assert.equal(checked.kind, "checked");
  checked.claim.release();
  owner.release();
});

test("signed extremal pins fail closed below the fixed candidate arithmetic bound", () => {
  const low = -(2n ** 53n);
  const scope = fixture([
    row("x", [-1n, 0n], low),
    row("y", [0n, 1n], low),
    row("gap", [1n, -1n], 0n, "le"),
  ]);
  const { budget, owner } = work(10000, 256);
  const proposal = proposeFixedDifference(scope, budget, owner);
  assert.equal(proposal?.proposition, "empty");
  const checked = verify(expectProof(scope, "empty"), proposal.proof, budget);
  assert.equal(checked.kind, "checked");
  checked.claim.release();
  proposal.release();
  owner.release();
  const small = createBudget(
    {
      counters: { work: 100, arithmetic: 500, allocatedSlots: 100 },
      storage: 100,
      maxBits: 55,
      maxDimension: 2,
    },
    createInvocation().invocation,
  );
  assert.throws(
    () => proposeFixedDifference(scope, small, storage(small)),
    (error) => {
      const status = interruption(error);
      return (
        status.kind === "unresolved" &&
        status.reason === "exhausted" &&
        status.resource === "bits"
      );
    },
  );
  assert.equal(small.snapshot().storage.live, 0);
});

test("the capped sparse anchored case pays bounded arithmetic and dense structural work", () => {
  const n = 24;
  const coordinates = Array.from({ length: n }, (_, i) => ({
    id: "axis-" + i,
    unit: "tick",
  }));
  const context = coordinateSpace({
    id: "wide",
    frame: "original",
    coordinates,
  });
  const pins = coordinates.map(({ id }, i) =>
    row(
      id,
      coordinates.map((_, j) => (i === j ? 1n : 0n)),
      BigInt(i),
    ),
  );
  const scope = fixture(pins, false, context);
  const budget = createBudget(
    {
      counters: {
        work: 2500,
        arithmetic: 16 * n,
        booleanNodes: n + 3,
        allocatedSlots: 370,
      },
      storage: 350,
      maxBits: 56,
      maxDimension: n,
    },
    createInvocation().invocation,
  );
  const owner = storage(budget);
  const result = proposeFixedDifference(scope, budget, owner);
  assert.equal(result?.proposition, "nonempty");
  assert.deepEqual(
    result.proof.point,
    coordinates.map((_, i) => q(BigInt(i))),
  );
  const spent = budget.snapshot().settledSpent;
  assert.ok(spent.work >= n * n);
  assert.equal(spent.arithmetic, 8 * n);
  result.release();
  owner.release();
  assert.equal(budget.snapshot().storage.live, 0);
  assert.equal(budget.snapshot().settledSpent.arithmetic, spent.arithmetic);
});

test("an earlier relative equality cannot displace an authored unary pivot in the difference certificate", () => {
  const scope = fixture([
    row("x", [1n, 0n], 0n),
    row("link", [1n, -1n], 0n),
    row("y", [0n, 1n], 1n),
  ]);
  const { budget, owner } = work();
  const candidate = proposeFixedDifference(scope, budget, owner);
  assert.equal(candidate?.proposition, "empty");
  const checked = verify(expectProof(scope, "empty"), candidate.proof, budget);
  assert.equal(checked.kind, "checked");
  checked.claim.release();
  candidate.release();
  owner.release();
  assert.equal(budget.snapshot().storage.live, 0);
});

test("a contradiction between duplicate unary pivots uses the one actually selected", () => {
  const scope = fixture([
    row("first-x", [1n, 0n], 0n),
    row("second-x", [1n, 0n], 1n),
    row("y", [0n, 1n], 0n),
  ]);
  const { budget, owner } = work();
  const candidate = proposeFixedDifference(scope, budget, owner);
  assert.equal(candidate?.proposition, "empty");
  const checked = verify(expectProof(scope, "empty"), candidate.proof, budget);
  assert.equal(checked.kind, "checked");
  checked.claim.release();
  candidate.release();
  owner.release();
});
