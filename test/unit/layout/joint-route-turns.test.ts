import { expect, it } from "vitest";
import { routeJointSketch } from "../../../src/layout/route/joint-route.js";
import { routeBounds } from "../../../src/layout/route/channel-layout.js";
import type { LayoutResult } from "../../../src/layout/types.js";
import {
  buildProblem,
  problemGraph,
} from "../../../src/layout/build-problem.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { fontTableMeasurer } from "../../../src/layout/measure.js";
import { jointSketchPlacement } from "../../../src/layout/relations/joint-placement.js";
import { safeSketch } from "../../../src/layout/sketch-safety.js";
import { bookMaps, sketchSource } from "../../../scripts/comparison/maps.mjs";

const graph = {
  nodes: [],
  lanes: [],
  edges: [{ id: "ab", from: "a", to: "b" }],
};

it.each([
  ["right", [110, 10, 20, 20], [30, 20], [110, 20]],
  ["left", [0, 110, 20, 20], [110, 120], [20, 120]],
  ["bottom", [10, 110, 20, 20], [20, 30], [20, 110]],
  ["top", [110, 0, 20, 20], [120, 110], [120, 20]],
] as const)(
  "turns ports toward boxes newly placed to the %s",
  (side, target, start, end) => {
    const horizontal = side === "right" || side === "left";
    const reverse = side === "left" || side === "top";
    const a: [number, number, number, number] = reverse
      ? [110, 110, 20, 20]
      : [10, 10, 20, 20];
    const b: [number, number, number, number] = horizontal
      ? [a[0], a[1] + 100, 20, 20]
      : [a[0] + 100, a[1], 20, 20];
    const original: LayoutResult = {
      nodes: { a, b },
      lanes: {},
      edges: {
        ab: {
          points: horizontal
            ? [
                [a[0] + 10, a[1] + 20],
                [b[0] + 10, b[1]],
              ]
            : [
                [a[0] + 20, a[1] + 10],
                [b[0], b[1] + 10],
              ],
        },
      },
    };
    const nodes: LayoutResult["nodes"] = { a, b: [...target] };
    const before = structuredClone({ original, nodes });
    const routed = routeJointSketch(graph, original, nodes, [300, 300]);
    expect(routed).not.toBeNull();
    expect(routed!.edges.ab.points).toEqual([[...start], [...end]]);
    expect(routed!.nodes).toEqual(nodes);
    expect({ original, nodes }).toEqual(before);
  },
);

const original: LayoutResult = {
  nodes: { a: [10, 10, 20, 20], b: [10, 110, 20, 20] },
  lanes: {},
  edges: {
    ab: {
      points: [
        [20, 30],
        [20, 110],
      ],
    },
  },
};
const nodes: LayoutResult["nodes"] = {
  a: [10, 10, 20, 20],
  b: [110, 10, 20, 20],
};

it("preserves unusual ports when moved boxes keep their facing direction", () => {
  const sideways: LayoutResult = {
    ...original,
    edges: {
      ab: {
        points: [
          [10, 20],
          [10, 120],
        ],
      },
    },
  };
  const moved: LayoutResult["nodes"] = {
    a: [30, 30, 20, 20],
    b: [30, 230, 20, 20],
  };
  const routed = routeJointSketch(graph, sideways, moved, [300, 300]);
  expect(routed).not.toBeNull();
  expect(routed!.edges.ab.points[0]).toEqual([30, 40]);
  expect(routed!.edges.ab.points.at(-1)).toEqual([30, 240]);
});

it("keeps a required departure side when the arrival direction turns", () => {
  const routed = routeJointSketch(
    graph,
    original,
    nodes,
    [160, 160],
    [
      {
        kind: "side",
        edge: "ab",
        end: "from",
        side: "bottom",
        strength: "required",
      },
    ],
  );
  expect(routed).not.toBeNull();
  expect(routed!.edges.ab.points[0]).toEqual([20, 30]);
  expect(routed!.edges.ab.points.at(-1)).toEqual([110, 20]);
});

it("preserves external engine offsets when the boxes turn", () => {
  const offset = {
    ...original,
    edges: {
      ab: {
        points: [
          [20, 32],
          [20, 108],
        ] as [number, number][],
      },
    },
  };
  const routed = routeJointSketch(graph, offset, nodes, [160, 160]);
  expect(routed).not.toBeNull();
  expect(routed!.edges.ab.points[0]).toEqual([20, 32]);
  expect(routed!.edges.ab.points.at(-1)).toEqual([120, 8]);
});

it("avoids new crossings on the certified dagre browser sketch", async () => {
  const manual = bookMaps().find((map) => map.id === "1-2")!.manual;
  const source = sketchSource(manual);
  const problem = buildProblem(source, fontTableMeasurer.measure);
  const graph = problemGraph(problem);
  const original = await dagreEngine.place!(problem);
  const placement = jointSketchPlacement(problem, original)!;
  const before = structuredClone({ original, placement });
  const routed = routeJointSketch(
    graph,
    original,
    placement.nodes,
    routeBounds(placement.nodes),
    problem.constraints,
  );
  expect(routed).not.toBeNull();
  expect(routed!.nodes).toEqual(placement.nodes);
  expect(safeSketch(source, graph, original, routed!, fontTableMeasurer)).toBe(
    true,
  );
  expect({ original, placement }).toEqual(before);
});
