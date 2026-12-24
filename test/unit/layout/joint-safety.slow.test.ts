import { routeDrawing } from "../fixtures/route-sketches.js";
import { expect, it } from "vitest";
import { ResolvedMapSchema } from "../../../src/schema.js";
import {
  sketchSource,
  stripGeometry,
} from "../../../scripts/comparison/maps.mjs";
import {
  buildProblem,
  problemGraph,
} from "../../../src/layout/build-problem.js";
import { elkEngine } from "../../../src/layout/elk.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { fontTableMeasurer as measure } from "../../../src/layout/measure.js";
import { jointSketchPlacement } from "../../../src/layout/relations/joint-placement.js";
import { routeJointSketch } from "../../../src/layout/route/joint-route.js";
import { routeBounds } from "../../../src/layout/route/channel-layout.js";
import { resolveJointSketch } from "../../../src/layout/resolve-joint-sketch.js";
import { safeJointSketch } from "../../../src/layout/joint-safety.js";
import { check } from "../../../src/layout/stages/report.js";
import { refine } from "../../../src/layout/stages/refine.js";
import { atWidth } from "../../../src/layout/width.js";
import fixture from "../../fixtures/map.json" with { type: "json" };

function clean() {
  const map = ResolvedMapSchema.parse(fixture);
  map.scenarios[0].repeatBadges = [];
  return map;
}

it.each([
  ["1-1", elkEngine, true],
  ["2-2", dagreEngine, true],
  ["fork", elkEngine, true],
  ["6-1", elkEngine, true],
  ["0-1", elkEngine, false],
] as const)(
  "checks reserved %s with %s at its final width",
  async (id, engine, safe) => {
    const source = sketchSource(routeDrawing(id));
    const problem = buildProblem(source, measure.measure);
    const graph = problemGraph(problem);
    const original = await engine.place!(problem);
    const placement = jointSketchPlacement(problem, original)!;
    const routed = routeJointSketch(
      graph,
      original,
      placement.nodes,
      routeBounds(placement.nodes),
      problem.constraints,
    )!;
    const before = resolveJointSketch(source, graph, original, measure, 39);
    const after = resolveJointSketch(source, graph, routed, measure, 39);
    const saved = structuredClone({ source, before, after });
    expect(
      safeJointSketch(source, before, after, measure, {
        measurer: measure,
        widthEm: 39,
      }),
    ).toBe(safe);
    expect({ source, before, after }).toEqual(saved);
  },
);

it("accepts an unchanged drawing with existing hard contacts", () => {
  const before = clean();
  before.edges.ab.badge = [35, 25];
  const source = stripGeometry(before);
  expect(check(source, before).hard).toBeGreaterThan(0);
  expect(
    safeJointSketch(source, before, structuredClone(before), measure),
  ).toBe(true);
});

it("does not trade one hard contact for another with the same total", () => {
  const before = clean();
  before.edges.ab.badge = [35, 25];
  const after = structuredClone(before);
  after.edges.ab.badge = [35, 115];
  const source = stripGeometry(before);
  expect(check(source, before).hard).toBe(1);
  expect(check(source, after).hard).toBe(1);
  expect(safeJointSketch(source, before, after, measure)).toBe(false);
});

it("rejects raw contacts even when refinement clears them", () => {
  const before = clean();
  const after = structuredClone(before);
  after.edges.ab.badge = [35, 25];
  const source = stripGeometry(before);
  const final = refine(after, atWidth(measure, after, 39));
  expect(check(source, final).hard).toBe(0);
  expect(
    safeJointSketch(source, before, after, measure, {
      measurer: measure,
      widthEm: 39,
    }),
  ).toBe(false);
});

it.each(["preferred", "required"] as const)(
  "checks %s pins independently of contact counts",
  (strength) => {
    const before = clean();
    const source = stripGeometry(before);
    source.layout = {
      hints: [{ kind: "pin", node: "a", at: [135, 25], strength }],
    };
    expect(safeJointSketch(source, before, before, measure)).toBe(
      strength === "preferred",
    );
  },
);

it("uses independent final-width metrics instead of saved label sizes", () => {
  const before = clean();
  const after = structuredClone(before);
  after.edges.ab.label = { text: "Go", at: [0, 80] };
  const source = stripGeometry(after);
  after.measurement = {
    name: "untrusted",
    labels: { ab: { width: 0, height: 0 } },
  };
  expect(safeJointSketch(source, before, after, measure)).toBe(true);
  // Only the candidate widens: using the engine width for both would miss this.
  after.viewBox[0] = 2000;
  expect(
    safeJointSketch(source, before, after, measure, {
      measurer: measure,
      widthEm: 39,
    }),
  ).toBe(false);
});

it("rejects a new crossing without any new hard contacts", () => {
  const before = clean();
  before.edges.other = { from: "a", to: "b", path: "M60,25 H180 V115 H60" };
  const after = structuredClone(before);
  after.edges.other.path = "M60,25 H100 V80 H0 V115 H10";
  const source = stripGeometry(before);
  expect(check(source, before).hard).toBe(0);
  expect(check(source, after).hard).toBe(0);
  expect(check(source, before).crossings.count).toBe(0);
  expect(check(source, after).crossings.count).toBe(1);
  expect(safeJointSketch(source, before, after, measure)).toBe(false);
});

it("rejects contacts introduced only during refinement", () => {
  const before = clean();
  // A stale bearing shifts the label into a box that fills the available space.
  before.nodes.a.box = [6, 0, 188, 200];
  const after = structuredClone(before);
  after.edges.ab.label = { text: "Go", at: [330, 30] };
  const source = stripGeometry(after);
  after.measurement = {
    name: "stale",
    labels: { ab: { left: -300, width: 12, height: 12 } },
  };
  expect(safeJointSketch(source, before, after, measure)).toBe(true);
  expect(
    safeJointSketch(source, before, after, measure, {
      measurer: measure,
      widthEm: 39,
    }),
  ).toBe(false);
});
