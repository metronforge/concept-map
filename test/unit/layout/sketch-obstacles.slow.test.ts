import { expect, test } from "vitest";
import { problemGraph } from "../../../src/layout/build-problem.js";
import type { LayoutProblem } from "../../../src/layout/problem.js";
import { sketchPlacement } from "../../../src/layout/relations/sketch-placement.js";
import { sketchRoutes } from "../../../src/layout/sketch-placement-routes.js";
import { shortenArrows } from "../../../src/layout/sketch-shortcuts.js";
import { bendCount } from "../../../src/layout/sketch-bends.js";
import type { ChannelGraph } from "../../../src/layout/route/channel-layout.js";
import type { LayoutResult } from "../../../src/layout/types.js";
import { sharedSegments } from "../../../src/layout/stages/shared-segments.js";
import { rows } from "../fixtures/route-sketches.js";

test("a lane narrower than its member leaves no cross-axis placement to route", () => {
  const problem: LayoutProblem = {
    nodes: [{ id: "a", width: 40, height: 20, lane: "work" }],
    edges: [],
    groups: [{ id: "work", label: { width: 12, height: 10 } }],
    constraints: [
      { kind: "pin", strength: "preferred", node: "a", position: [20, 40] },
    ],
  };
  const engine: LayoutResult = {
    nodes: { a: [0, 30, 40, 20] },
    edges: {},
    lanes: { work: [0, 0, 39, 80] },
  };
  const placed = sketchPlacement(problem, engine);
  expect(placed).toBeNull();
  expect(sketchRoutes(problem, problemGraph(problem), engine, placed)).toEqual(
    [],
  );
  engine.lanes.work[2] = 40;
  expect(sketchPlacement(problem, engine)).toEqual(engine.nodes);
});

test("a short track cannot fit a wide label by reversing its source port", () => {
  const engine: LayoutResult = {
    nodes: { a: [30, 20, 40, 40], b: [30, 200, 40, 40] },
    edges: {
      ab: {
        points: [
          [30, 40],
          [15, 40],
          [15, 80],
          [10, 80],
          [10, 220],
          [30, 220],
        ],
      },
    },
    lanes: {},
  };
  // Only the left corridor is available. Moving its track right far enough
  // to keep the 40-unit label inside would pass x=30 at both terminals.
  const graph: ChannelGraph = {
    nodes: [],
    lanes: [],
    edges: [
      {
        id: "ab",
        from: "a",
        to: "b",
        label: { width: 40, height: 12, text: "wide" },
      },
    ],
    geometry: () => ({
      obstacles: () =>
        Object.entries(engine.nodes).map(([id, box]) => ({ id, box })),
    }),
    tracks: ({ edges }, assemble) => {
      const { from, to } = edges[0];
      if (from.sides[0] !== "left" || to.sides[0] !== "left") return null;
      return assemble([
        { id: "ab", points: [from.point, [10, 40], [10, 220], to.point] },
      ]);
    },
  };
  const result = shortenArrows(graph, engine, 2, bendCount, () => true)!;
  expect(result.edges.ab.points).toEqual([
    [30, 40],
    [10, 40],
    [10, 220],
    [30, 220],
  ]);
  expect(result.edges.ab.label![0]).toBeLessThan(20);
});

test("shared stretches between unrelated arrows count separately from crossings", () => {
  const map = rows();
  map.edges.a_d.path = "M100 100 V140 H200 V200 H100 V240";
  map.edges.b_e.path = "M270 100 V140 H150 V220 H270 V240";
  expect(sharedSegments(map, 10.5, 1)).toEqual([
    { a: "a_d", b: "b_e", length: 4.76 },
  ]);
});
