import { offset } from "../fixtures/route-sketches.js";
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
import { sketchSource } from "../../../scripts/comparison/maps.mjs";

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

it("routes the certified dagre sketch with an inward original terminal", async () => {
  const manual = offset();
  const problem = buildProblem(sketchSource(manual), fontTableMeasurer.measure);
  const original = await dagreEngine.place!(problem);
  const placement = jointSketchPlacement(problem, original)!;
  // Reproduce a terminal one rounding error inside the source box.
  const point = original.edges.a_b.points[0];
  const [x, y, w, h] = original.nodes.a;
  const axis = point[0] === x || point[0] === x + w ? 0 : 1;
  const sign = point[axis] === [x, y][axis] ? 1 : -1;
  point[axis] += (sign * Number.EPSILON * point[axis]) / 1.5;
  expect(point[0]).toBeGreaterThan(x);
  expect(point[0]).toBeLessThan(x + w);
  expect(point[1]).toBeGreaterThan(y);
  expect(point[1]).toBeLessThan(y + h);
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
