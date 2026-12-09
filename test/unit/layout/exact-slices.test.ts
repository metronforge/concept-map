import assert from "node:assert/strict";
import { test } from "vitest";
import { buildProblem } from "../../../src/layout/build-problem.js";
import { exactSlice } from "../../../src/layout/exact/envelope.js";
import { prepareExact } from "../../../src/layout/exact/placement.js";
import { inspectGrid } from "../../../src/layout/math/grid-lattice.js";
import { inspectClaim } from "../../../src/layout/math/proof.js";
import {
  fontTableMeasurer,
  measureLabel,
} from "../../../src/layout/measure.js";

import { exactSource as source } from "./exact-source-fixture.js";

function run(map: ReturnType<typeof source>) {
  return prepareExact(map, buildProblem(map, measureLabel), fontTableMeasurer);
}

test("two pins and a two-axis midpoint determine the same original point under M and G", () => {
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

test("grid exclusion is equality-layer evidence and stays scoped to its measured revision", () => {
  const obstruction = run(source(false, true));
  assert.equal(obstruction.kind, "grid-excluded");
  const layer = inspectGrid(obstruction.view);
  assert.equal(layer?.kind, "excluded");
  assert.ok(layer.terms.length > 0);
  obstruction.release();
  assert.equal(inspectGrid(obstruction.view), undefined);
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

test("a certified coordinate attainment is scoped to the rational stage, never chosen for placement", () => {
  const candidate = run(source(true));
  assert.equal(candidate.kind, "member");
  const audit = candidate.objective;
  assert.equal(audit?.kind, "checked");
  assert.equal(audit.claim.expected.scope.domain.kind, "rational");
  assert.equal(candidate.claim.expected.scope.domain.kind, "grid");
  assert.equal(
    audit.claim.expected.scope.model,
    candidate.claim.expected.scope.model,
  );
  assert.equal(audit.claim.expected.stage, "leading-edge");
  candidate.release();
});

test("exhausting the optional objective replay preserves the prior checked grid incumbent", () => {
  const map = source(true);
  const candidate = prepareExact(
    map,
    buildProblem(map, measureLabel),
    fontTableMeasurer,
    undefined,
    undefined,
    undefined,
    {
      counters: {
        work: 1,
        proofSteps: 0,
        arithmetic: 0,
        booleanNodes: 0,
        admissionSteps: 0,
        allocatedSlots: 0,
      },
      storage: 0,
    },
  );
  assert.equal(candidate.kind, "member");
  assert.equal(candidate.objective?.kind, "incomplete");
  assert.deepEqual(candidate.objective.primal.score, {
    kind: "unresolved",
    reason: "exhausted",
    resource: "proofSteps",
  });
  assert.equal(inspectClaim(candidate.claim)?.kind, "member");
  const proposal = {
    nodes: {
      a: [0, 0, 60, 36],
      m: [120, 0, 60, 36],
      z: [240, 0, 60, 36],
    } as Record<string, [number, number, number, number]>,
    edges: {},
    lanes: {},
  };
  assert.deepEqual(candidate.accept(proposal)?.nodes.m, [180, 140, 60, 36]);
  candidate.release();
  assert.equal(inspectClaim(candidate.claim), undefined);
});
