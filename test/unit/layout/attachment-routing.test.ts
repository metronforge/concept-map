import { expect, test } from "vitest";
import { buildProblem, problemGraph } from "@src/layout/build-problem.js";
import { fontTableMeasurer } from "@src/layout/measure.js";
import { routeChannel } from "@src/layout/route/channel.js";
import { channelInput } from "@src/layout/route/channel-input.js";
import { routeBounds } from "@src/layout/route/channel-layout.js";
import { routeIssues } from "@src/layout/route/route-audit.js";
import { sketchGeometry } from "@src/layout/sketch-geometry.js";
import type { LayoutPoint, LayoutResult } from "@src/layout/types.js";
import { source } from "./same-rank-fixture.js";

function setup(x: number, end: number, visits: number) {
  const map = source();
  map.nodes.c = { label: "C", layer: "service" };
  map.edges.ab = { from: "a", to: "b" };
  const s = map.scenarios[0];
  s.display.nodeBadges = true;
  s.steps = Array.from({ length: visits }, (_, i) => ({
    ...s.steps[0],
    id: "visit" + i,
    current: ["c"],
    show: ["a", "b", "c"],
  }));
  const graph = {
    ...problemGraph(buildProblem(map, fontTableMeasurer.measure, false)),
    geometry: sketchGeometry(map, () => () => []),
  };
  const original: LayoutResult = {
    nodes: {
      a: [x - 20, 40, 40, 30],
      b: [x, end, 40, 30],
      c: [100, 100, 70, 40],
    },
    edges: {
      ab: {
        points: [
          [x, 70],
          [x, end],
        ],
      },
    },
    lanes: {},
  };
  const { nodes } = original;
  const input = channelInput(graph, original, nodes)!;
  const problem = {
    ...input,
    viewBox: routeBounds(nodes),
    obstacles: graph.geometry(nodes).obstacles,
  };
  return { graph, original, problem };
}

test("the empty corner of a number's bounds stays open", () => {
  const { original, problem } = setup(175, 95, 1);
  expect(routeChannel(problem)[0].points).toEqual(original.edges.ab.points);
  expect(routeIssues(problem, problem.edges[0], original.edges.ab)).toEqual([]);
});

test.each([false, true])(
  "a port stays on the rectangle under its own number (reverse %s)",
  (reverse) => {
    const { problem } = setup(168, 180, 1);
    const { id, from } = problem.edges[0];
    const to = {
      id: "c",
      point: [168, 100] as LayoutPoint,
      sides: ["top" as const],
      kind: "node" as const,
    };
    const edge = reverse ? { id, from: to, to: from } : { id, from, to };
    const [route] = routeChannel({ ...problem, edges: [edge] });
    expect(route.points).toEqual([edge.from.point, edge.to.point]);
    expect(routeIssues(problem, edge, { points: route.points! })).toEqual([]);
  },
);
