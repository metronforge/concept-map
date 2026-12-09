import assert from "node:assert/strict";
import { test } from "vitest";
import { buildProblem } from "../../../src/layout/build-problem.js";
import { exactSlice } from "../../../src/layout/exact/envelope.js";
import { prepareExact } from "../../../src/layout/exact/placement.js";
import { checkSingleton } from "../../../src/layout/exact/singleton.js";
import { createBudget } from "../../../src/layout/math/budget.js";
import { createInvocation } from "../../../src/layout/math/invocation.js";
import { createModel } from "../../../src/layout/math/ledger.js";
import { expectProof } from "../../../src/layout/math/proof-context.js";
import { inspectClaim, verify } from "../../../src/layout/math/proof.js";
import { createScope, originalDomain } from "../../../src/layout/math/scope.js";
import { coordinateSpace } from "../../../src/layout/math/values.js";
import {
  fontTableMeasurer,
  measureLabel,
} from "../../../src/layout/measure.js";
import { interruption, storage } from "../../../src/layout/shadow/work.js";
import { exactSource as source } from "./exact-source-fixture.js";

function run(map: ReturnType<typeof source>) {
  return prepareExact(map, buildProblem(map, measureLabel), fontTableMeasurer);
}

test("two pins and a two-axis midpoint determine the same original point with or without a minimum", () => {
  for (const minimum of [false, true]) {
    const candidate = run(source(minimum));
    assert.equal(candidate.kind, "member");
    assert.equal(candidate.slice, minimum ? "mixed" : "grid");
    const evidence = inspectClaim(candidate.claim);
    assert.equal(evidence?.kind, "member");
    // Equal measured rectangles: centres (30,18), (210,158) and
    // (390,298) minus half the fixed 60 by 36 attachments.
    assert.deepEqual(
      evidence.point.map(({ numerator }) => numerator),
      [0n, 0n, 11520n, 8960n, 23040n, 17920n],
    );
    assert.ok(evidence.point.every(({ denominator }) => denominator === 1n));
    candidate.release();
    assert.equal(inspectClaim(candidate.claim), undefined);
  }
});

test("the unique half-tick point has a rational receipt and no checked original-grid membership", () => {
  for (const minimum of [false, true]) {
    const result = run(source(minimum, true));
    assert.equal(result.kind, "off-grid");
    const member = inspectClaim(result.claim);
    assert.equal(member?.kind, "member");
    assert.equal(result.claim.expected.proposition, "rational-nonempty");
    assert.equal(result.claim.expected.scope.domain.kind, "grid");
    assert.deepEqual(member.point[2], q(23041n, 2n));
    result.release();
    assert.equal(inspectClaim(result.claim), undefined);
  }
});

test("a false original minimum must defer even if the equalities determine a point", () => {
  for (const fraction of [false, true]) {
    const map = source(true, fraction);
    const minimum = map.layout!.hints[3]!;
    assert.equal(minimum.kind, "relation");
    minimum.gap = 1000;
    assert.deepEqual(run(map), { kind: "rejected" });
  }
});

test("one-axis interpolation, missing pins and authored preferences fail the exact admission envelope", () => {
  const map = source();
  const hint = map.layout!.hints[2]!;
  assert.equal(hint.kind, "between");
  hint.axes = ["x"];
  const eligible = () =>
    exactSlice(map, buildProblem(map, measureLabel), fontTableMeasurer);
  assert.equal(eligible(), undefined);
  hint.axes = ["x", "y"];
  hint.strength = "preferred";
  assert.equal(eligible(), undefined);
  hint.strength = "required";
  map.layout!.hints.shift();
  assert.equal(eligible(), undefined);
});

const q = (numerator: bigint, denominator = 1n) => ({ numerator, denominator });
const space = coordinateSpace({
  id: "scope",
  frame: "source-leading-edges",
  coordinates: ["ax", "ay", "mx", "my", "zx", "zy"].map((id) => ({
    id,
    unit: "layout-tick",
  })),
});

function row(id: string, coefficients: bigint[], bound = 0n) {
  return {
    id,
    origin: id,
    row: {
      relation: "eq",
      coefficients: coefficients.map((value) => q(value)),
      bound: q(bound),
    },
  };
}

function model(y: bigint[], xBound = 0n) {
  const occurrences = [
    row("ax", [2n, 0n, 0n, 0n, 0n, 0n], xBound),
    row("ay", [0n, 2n, 0n, 0n, 0n, 0n]),
    row("zx", [0n, 0n, 0n, 0n, 2n, 0n], xBound),
    row("zy", [0n, 0n, 0n, 0n, 0n, 2n]),
    row("mx", [-2n, 0n, 4n, 0n, -2n, 0n]),
    row("my", y),
  ];
  return createModel({
    space,
    revisionLabel: "same",
    measurement: "same",
    occurrences,
    groups: [
      {
        id: "g",
        formula: {
          kind: "and",
          children: occurrences.map(({ id }) => ({
            kind: "atom",
            occurrence: id,
          })),
        },
      },
    ],
  });
}

const originalGrid = originalDomain(space, { kind: "grid", step: q(1n) });
const y = [0n, -2n, 0n, 4n, 0n, -2n];

function budget(maxBits = 256) {
  return createBudget(
    {
      maxBits,
      maxDimension: 6,
      storage: 12000,
      counters: {
        work: 60000,
        arithmetic: 15000,
        allocatedSlots: 22000,
        proofSteps: 1000,
        booleanNodes: 1000,
        admissionSteps: 100,
      },
    },
    createInvocation().invocation,
  );
}

test("six rows with a duplicate pivot or cross-axis dependencies do not certify full rank", () => {
  for (const fake of [
    [-2n, 0n, 4n, 0n, -2n, 0n],
    [-2n, -2n, 0n, 4n, 0n, 0n],
  ]) {
    const work = budget();
    const owner = storage(work);
    assert.deepEqual(
      checkSingleton(createScope(model(fake), originalGrid), work, owner),
      { kind: "unfixed" },
    );
    assert.equal(work.snapshot().settledSpent.proofSteps, 0);
    owner.release();
    assert.equal(work.snapshot().storage.live, 0);
  }
});

test("a nonunit grid, issued branch or selection cannot enter the singleton adapter", () => {
  const mandatory = model(y, 3n);
  const half = originalDomain(space, { kind: "grid", step: q(1n, 2n) });
  const fractional = createScope(mandatory, half);
  const restricted = { formula: { kind: "true" }, occurrences: [] };
  const actualConstraint = {
    ...restricted,
    formula: { kind: "and", children: [] },
  };
  const work = budget();
  const owner = storage(work);
  const checked = verify(
    expectProof(fractional, "nonempty"),
    {
      scope: fractional,
      rule: "membership",
      point: [q(3n, 2n), q(0n), q(3n, 2n), q(0n), q(3n, 2n), q(0n)],
    },
    work,
  );
  assert.equal(checked.kind, "checked");
  checked.claim.release();
  for (const scope of [
    fractional,
    createScope(mandatory, originalGrid, actualConstraint),
    createScope(mandatory, originalGrid, undefined, actualConstraint),
  ]) {
    assert.deepEqual(checkSingleton(scope, work, owner), {
      kind: "unsupported",
      reason: "singleton-scope",
    });
  }
  assert.throws(
    () =>
      checkSingleton({ ...createScope(mandatory, originalGrid) }, work, owner),
    /Unvalidated scope/,
  );
  owner.release();
  assert.equal(work.snapshot().storage.live, 0);
});

test("asymmetric one-third interpolation uses measured centres in original coordinates", () => {
  const map = source();
  map.nodes.z!.label = "longer endpoint attachment";
  const target = map.layout!.hints[2]!;
  assert.equal(target.kind, "between");
  target.at = [1, 3];
  target.axes = ["y", "x"];
  const result = run(map);
  assert.ok(result.kind === "member" || result.kind === "off-grid");
  const evidence = inspectClaim(result.claim);
  assert.equal(evidence?.kind, "member");
  const sizes = buildProblem(map, measureLabel).nodes;
  const tick = (n: number) => BigInt(n * 64);
  for (const axis of [0, 1] as const) {
    const sizesAtAxis = sizes.map((node) =>
      tick(axis ? node.height : node.width),
    );
    const middle = evidence.point[2 + axis]!;
    const centreA = [3840n, 2304n][axis];
    const centreZ = [49920n, 38144n][axis];
    assert.equal(
      3n * (2n * middle.numerator + sizesAtAxis[1]! * middle.denominator),
      (2n * centreA + centreZ) * middle.denominator,
    );
  }
  result.release();
});

test("singleton bit-cap exhaustion occurs before membership replay or receipt issuance", () => {
  const work = budget(63);
  const owner = storage(work);
  assert.throws(
    () => checkSingleton(createScope(model(y), originalGrid), work, owner),
    (reason) => {
      const outcome = interruption(reason);
      return (
        outcome.kind === "unresolved" &&
        outcome.reason === "exhausted" &&
        outcome.resource === "bits"
      );
    },
  );
  assert.equal(work.snapshot().settledSpent.proofSteps, 0);
  owner.release();
  assert.equal(work.snapshot().storage.live, 0);
});
