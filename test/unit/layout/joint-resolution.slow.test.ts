import { routeDrawing } from "../fixtures/route-sketches.js";
import { expect, it } from "vitest";
import { bookMaps, sketchSource } from "../../../scripts/comparison/maps.mjs";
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
import { resolveMeasured } from "../../../src/layout/resolve-measured.js";
import { placeAnnotations } from "../../../src/layout/stages/placement.js";
import { newRoutingDefects } from "../../../src/layout/routing-defects.js";
import { check } from "../../../src/layout/stages/report.js";
import { refine } from "../../../src/layout/stages/refine.js";
import { atWidth } from "../../../src/layout/width.js";

it.each([
  ["1-1", elkEngine],
  ["2-4", elkEngine],
  ["peers", dagreEngine],
  ["rows", elkEngine],
  ["2-2", dagreEngine],
  ["fork", dagreEngine],
  ["offset", dagreEngine],
  ["diagonal", dagreEngine],
  ["rows", dagreEngine],
  ["blocked", dagreEngine],
  ["offset", elkEngine],
  ["diagonal", elkEngine],
  ["fork", elkEngine],
] as const)("reserves narrow raw labels for %s with %s", async (id, engine) => {
  const source = sketchSource(routeDrawing(id));
  // A reservation case needs text even on the bare routing fixtures.
  const firstEdge = Object.values(source.edges)[0];
  firstEdge.label ??= "go";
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
  const inputs = structuredClone({ source, graph, original, routed });
  const before = resolveJointSketch(source, graph, original, measure, 39);
  const after = resolveJointSketch(source, graph, routed, measure, 39);
  const options = (map: typeof after) => ({
    measureLabel: atWidth(measure, map, 39),
  });
  expect(
    newRoutingDefects(source, before, after, options(before), options(after)),
  ).toEqual([]);
  const refinedBefore = refine(before, options(before).measureLabel);
  const refinedAfter = refine(after, options(after).measureLabel);
  expect(
    newRoutingDefects(
      source,
      refinedBefore,
      refinedAfter,
      options(before),
      options(after),
    ),
  ).toEqual([]);
  for (const [a, b] of [
    [before, after],
    [refinedBefore, refinedAfter],
  ]) {
    expect(check(source, b).crossings.count).toBeLessThanOrEqual(
      check(source, a).crossings.count,
    );
    expect(
      check(source, b).constraints.filter(
        (c) => c.strength === "required" && !c.holds,
      ),
    ).toEqual([]);
  }
  // Resolution can translate the drawing, but must preserve the certified geometry.
  const first = Object.keys(routed.nodes)[0];
  const shift = [0, 1].map(
    (axis) => after.nodes[first].box[axis] - routed.nodes[first][axis],
  );
  for (const [node, box] of Object.entries(routed.nodes)) {
    expect(after.nodes[node].box.slice(2)).toEqual(box.slice(2));
    for (const axis of [0, 1])
      expect(after.nodes[node].box[axis] - box[axis]).toBeCloseTo(
        shift[axis],
        10,
      );
  }
  expect({ source, graph, original, routed }).toEqual(inputs);
});

it.each([undefined, 10000])(
  "retains natural annotation placement at width %s",
  async (width) => {
    const source = sketchSource(
      bookMaps().find((map) => map.id === "1-1")!.manual,
    );
    const graph = problemGraph(buildProblem(source, measure.measure));
    const original = await elkEngine.layout(graph);
    expect(resolveJointSketch(source, graph, original, measure, width)).toEqual(
      placeAnnotations(resolveMeasured(source, graph, original, measure)),
    );
  },
);
