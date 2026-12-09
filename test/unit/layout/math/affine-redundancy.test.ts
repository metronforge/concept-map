import assert from "node:assert/strict";
import { test } from "vitest";
import { reduceAffine } from "../../../../src/layout/math/affine-reduction.js";
import { createBudget } from "../../../../src/layout/math/budget.js";
import { createInvocation } from "../../../../src/layout/math/invocation.js";
import { expectProof } from "../../../../src/layout/math/proof-context.js";
import { verify } from "../../../../src/layout/math/proof.js";
import { createRevisionSlot } from "../../../../src/layout/math/revision-trial.js";
import { createModel } from "../../../../src/layout/math/ledger.js";
import {
  createScope,
  originalDomain,
} from "../../../../src/layout/math/scope.js";
import { coordinateSpace } from "../../../../src/layout/math/values.js";

const q = (numerator: bigint, denominator = 1n) => ({ numerator, denominator });
const row = (id: string, coefficients: bigint[], bound: bigint) => ({
  id,
  origin: id,
  row: {
    relation: "eq",
    coefficients: coefficients.map((n) => q(n)),
    bound: q(bound),
  },
});
const dimension = 4;
const space = coordinateSpace({
  id: "coordinates",
  frame: "source",
  coordinates: Array.from({ length: dimension }, (_, axis) => ({
    id: String(axis),
    unit: "tick",
  })),
});
const domain = originalDomain(space, { kind: "rational" });
const independent = [
  row("x", [1n, 0n, 0n, 0n], 3n),
  row("y", [0n, 1n, 0n, 0n], 5n),
];
const redundant = row("same-model", [2n, -3n, 0n, 0n], -9n);

function scope(occurrences: ReturnType<typeof row>[]) {
  const model = createModel({
    space,
    revisionLabel: "fixture",
    measurement: "original",
    occurrences,
    groups: occurrences.map(({ id }) => ({
      id,
      formula: { kind: "atom", occurrence: id },
    })),
  });
  return createScope(model, domain);
}

function budget(arithmetic = 100000, control = createInvocation()) {
  return createBudget(
    {
      storage: 10000,
      maxBits: 128,
      maxDimension: dimension,
      counters: {
        work: 100000,
        arithmetic,
        allocatedSlots: 100000,
        booleanNodes: 1000,
        proofSteps: 1000,
        admissionSteps: 1000,
      },
    },
    control.invocation,
  );
}

test("inserting a redundant row pays for kernel and residual but not an unused dual proof", () => {
  const base = budget();
  const plain = reduceAffine(scope(independent), base);
  assert.equal(plain.kind, "view");
  const first = base.snapshot().settledSpent.arithmetic;
  // At rank two there are two kernel columns. Three dot products of four
  // cells (two operations each) plus residual add and negate = 26.
  const tight = budget(first + 26);
  const withRedundancy = scope([...independent, redundant]);
  const reduced = reduceAffine(withRedundancy, tight);
  assert.equal(reduced.kind, "view");
  assert.equal(tight.snapshot().settledSpent.arithmetic, first + 26);
  assert.deepEqual(reduced.view.point, [q(3n), q(5n), q(0n), q(0n)]);
  assert.equal(reduced.view.kernel.length, 2);
  assert.deepEqual(reduced.view.kernel, plain.view.kernel);
  assert.deepEqual(
    reduced.view.equalities,
    withRedundancy.model.ledger.occurrences,
  );
  assert.equal(reduced.view.equalities[2]?.origin, "same-model");
  reduced.view.release();
  plain.view.release();
  assert.equal(tight.snapshot().storage.live, 0);
  assert.equal(tight.snapshot().settledSpent.arithmetic, first + 26);
});

test("a dependent contradiction still replays on applicable original rows", () => {
  const original = scope([
    ...independent,
    redundant,
    row("conflict", [2n, -3n, 0n, 0n], -8n),
  ]);
  const work = budget();
  const candidate = reduceAffine(original, work);
  assert.equal(candidate.kind, "linear-candidate");
  assert.deepEqual(
    candidate.terms.map(({ occurrence }) => occurrence.id),
    ["x", "y", "conflict"],
  );
  const verdict = verify(
    expectProof(original, "empty"),
    {
      scope: original,
      rule: "linear",
      terms: candidate.terms,
    },
    work,
  );
  assert.equal(verdict.kind, "checked");
  verdict.claim.release();
  candidate.release();
  assert.equal(work.snapshot().storage.live, 0);
});

test("cancelling a dependent check retains admitted work and issues no view", () => {
  const reference = budget();
  const prior = reduceAffine(scope(independent), reference);
  assert.equal(prior.kind, "view");
  prior.view.release();
  const first = reference.snapshot().settledSpent.arithmetic;
  let observed = () => false;
  const control = createInvocation({
    get aborted() {
      return observed();
    },
  });
  const work = budget(100000, control);
  observed = () => work.snapshot().settledSpent.arithmetic >= first + 2;
  assert.deepEqual(reduceAffine(scope([...independent, redundant]), work), {
    kind: "cancelled",
  });
  assert.equal(work.snapshot().settledSpent.arithmetic, first + 2);
  assert.ok(work.snapshot().settledSpent.work > 0);
  assert.equal(work.snapshot().storage.live, 0);
});

test("rollback keeps the original redundant occurrence and prevents cross-scope replay", () => {
  const original = scope([...independent, redundant]);
  const work = budget();
  const reduced = reduceAffine(original, work);
  assert.equal(reduced.kind, "view");
  const txn = createRevisionSlot(original).begin(work);
  assert.equal(txn.kind, "allowed");
  const altered = txn.value.edit({
    revisionLabel: "without duplicate",
    withdraw: ["same-model"],
  });
  assert.equal(altered.kind, "allowed");
  const rebuilt = reduceAffine(altered.value, work);
  assert.equal(rebuilt.kind, "view");
  assert.deepEqual(rebuilt.view.point, reduced.view.point);
  assert.deepEqual(rebuilt.view.kernel, reduced.view.kernel);
  assert.equal(rebuilt.view.equalities.length, 2);
  const used = work.snapshot().settledSpent.arithmetic;
  assert.equal(txn.value.rollback(), true);
  assert.equal(txn.value.current(), original);
  assert.deepEqual(reduced.view.equalities, original.model.ledger.occurrences);
  assert.equal(work.snapshot().settledSpent.arithmetic, used);
  const oldProof = {
    scope: original,
    rule: "membership",
    point: reduced.view.point,
  };
  assert.deepEqual(
    verify(expectProof(altered.value, "nonempty"), oldProof, work),
    { kind: "rejected" },
  );
  const checked = verify(expectProof(original, "nonempty"), oldProof, work);
  assert.equal(checked.kind, "checked");
  checked.claim.release();
  rebuilt.view.release();
  reduced.view.release();
  work.finish();
  assert.equal(work.snapshot().storage.live, 0);
});
