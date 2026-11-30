import { expect, it } from "vitest";
import { routeJointSketch } from "../../../src/layout/route/joint-route.js";
import type { LayoutResult } from "../../../src/layout/types.js";
import {
  buildProblem,
  problemGraph,
} from "../../../src/layout/build-problem.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { fontTableMeasurer } from "../../../src/layout/measure.js";
import { jointSketchPlacement } from "../../../src/layout/relations/joint-placement.js";
import { routeBounds } from "../../../src/layout/route/channel-layout.js";
import { bookMaps, sketchSource } from "../../../scripts/comparison/maps.mjs";

const graph = {
  nodes: [],
  lanes: [],
  edges: [{ id: "ab", from: "a", to: "b" }],
};

it.each([
  [
    "top",
    [20, 10.000000000000002],
    [80, 10.000000000000002],
    [20, 10],
    [80, 10],
  ],
  [
    "bottom",
    [20, 29.999999999999996],
    [80, 29.999999999999996],
    [20, 30],
    [80, 30],
  ],
  [
    "left",
    [10.000000000000002, 20],
    [10.000000000000002, 80],
    [10, 20],
    [10, 80],
  ],
  [
    "right",
    [29.999999999999996, 20],
    [29.999999999999996, 80],
    [30, 20],
    [30, 80],
  ],
] as const)(
  "routes original %s ports with inward machine roundoff",
  (side, from, to, wantFrom, wantTo) => {
    const vertical = side === "left" || side === "right";
    const original: LayoutResult = {
      nodes: {
        a: [10, 10, 20, 20],
        b: vertical ? [10, 70, 20, 20] : [70, 10, 20, 20],
      },
      edges: { ab: { points: [[...from], [...to]] } },
      lanes: {},
    };
    const before = structuredClone(original);
    const routed = routeJointSketch(
      graph,
      original,
      original.nodes,
      [120, 120],
    );
    expect(routed).not.toBeNull();
    expect(routed!.edges.ab.points[0]).toEqual(wantFrom);
    expect(routed!.edges.ab.points.at(-1)).toEqual(wantTo);
    expect(routed!.nodes).toEqual(original.nodes);
    expect(original).toEqual(before);
  },
);

it.each([1e-6, 1, 10])(
  "refuses an original port %s units inside its box",
  (inset) => {
    const original: LayoutResult = {
      nodes: { a: [10, 10, 20, 20], b: [70, 10, 20, 20] },
      edges: {
        ab: {
          points: [
            [30 - inset, 20],
            [70, 20],
          ],
        },
      },
      lanes: {},
    };
    expect(
      routeJointSketch(graph, original, original.nodes, [120, 120]),
    ).toBeNull();
  },
);

it("routes the certified dagre book sketch with an inward original terminal", async () => {
  const manual = bookMaps().find((map) => map.id === "2-6")!.manual;
  const problem = buildProblem(sketchSource(manual), fontTableMeasurer.measure);
  const original = await dagreEngine.place!(problem);
  const placement = jointSketchPlacement(problem, original)!;
  const before = structuredClone({ original, placement });
  const routed = routeJointSketch(
    problemGraph(problem),
    original,
    placement.nodes,
    routeBounds(placement.nodes),
  );
  expect(routed).not.toBeNull();
  expect(routed!.nodes).toEqual(placement.nodes);
  expect({ original, placement }).toEqual(before);
});
