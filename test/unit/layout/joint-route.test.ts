import { routeDrawing } from "../fixtures/route-sketches.js";
import { expect, it } from "vitest";
import { routeIssues } from "../../../src/layout/route/route-audit.js";
import { routeBounds } from "../../../src/layout/route/channel-layout.js";
import { routeJointSketch } from "../../../src/layout/route/joint-route.js";
import type { LayoutResult } from "../../../src/layout/types.js";
import {
  buildProblem,
  problemGraph,
} from "../../../src/layout/build-problem.js";
import { elkEngine } from "../../../src/layout/elk.js";
import { fontTableMeasurer } from "../../../src/layout/measure.js";
import { jointSketchPlacement } from "../../../src/layout/relations/joint-placement.js";
import { checkObjectiveCertificate } from "../../../src/layout/math/check-objective.js";
import { normalizeRelations } from "../../../src/layout/math/normalize.js";
import { sketchSource } from "../../../scripts/comparison/maps.mjs";

it.each(["top", "right", "bottom", "left"] as const)(
  "keeps a moved %s attachment routable despite floating-point engine coordinates",
  (side) => {
    const vertical = side === "top" || side === "bottom";
    const reverse = side === "top" || side === "left";
    const box = (along: number): LayoutResult["nodes"][string] =>
      vertical ? [10, along, 20, 36] : [along, 10, 36, 20];
    const original: LayoutResult = {
      nodes: { a: box(588.6), b: box(188.6) },
      edges: {},
      lanes: {},
    };
    const start = reverse ? "b" : "a";
    const end = reverse ? "a" : "b";
    const point = (id: string, far: boolean): [number, number] => {
      const [x, y, width, height] = original.nodes[id];
      return vertical
        ? [x + width / 2, far ? y + height : y]
        : [far ? x + width : x, y + height / 2];
    };
    original.edges.ab = {
      points: [point(start, !reverse), point(end, reverse)],
    };
    const before = structuredClone(original);
    const nodes = { a: box(12), b: box(112) };
    const routed = routeJointSketch(
      { nodes: [], lanes: [], edges: [{ id: "ab", from: start, to: end }] },
      original,
      nodes,
      [200, 200],
    );
    expect(routed).not.toBeNull();
    expect(routed!.edges.ab.points).toEqual(
      vertical
        ? reverse
          ? [
              [20, 112],
              [20, 48],
            ]
          : [
              [20, 48],
              [20, 112],
            ]
        : reverse
          ? [
              [112, 20],
              [48, 20],
            ]
          : [
              [48, 20],
              [112, 20],
            ],
    );
    expect(original).toEqual(before);
    expect(routed!.nodes).toEqual(nodes);
  },
);

it.each(["fork", "rows", "6-1", "diagonal", "peers", "offset", "blocked"])(
  "routes certified sketch %s without moving its boxes",
  async (id) => {
    const manual = routeDrawing(id);
    const problem = buildProblem(
      sketchSource(manual),
      fontTableMeasurer.measure,
    );
    const graph = problemGraph(problem);
    const original = await elkEngine.place!(problem);
    const placement = jointSketchPlacement(problem, original)!;
    const before = structuredClone({ original, placement });
    const routed = routeJointSketch(
      graph,
      original,
      placement.nodes,
      routeBounds(placement.nodes),
    );
    expect(routed).not.toBeNull();
    expect(routed!.nodes).toEqual(placement.nodes);
    const relations = normalizeRelations(placement.system);
    const positions = [
      0,
      ...relations.variables.map((name, i) => {
        const box = routed!.nodes[name.slice(2)];
        return box
          ? box[name.startsWith("x.") ? 0 : 1] * 64
          : placement.positions[i + 1];
      }),
    ];
    expect(
      checkObjectiveCertificate(
        relations,
        placement.terms,
        positions,
        placement.certificate,
      ),
    ).toBe(true);
    expect({ original, placement }).toEqual(before);
  },
);

it("keeps corner sides, external offsets and geometry outside the routed graph", () => {
  const graph = {
    nodes: [],
    lanes: [],
    edges: [{ id: "ab", from: "a", to: "b", label: { width: 8, height: 4 } }],
  };
  const original: LayoutResult = {
    nodes: { a: [0, 0, 10, 10], b: [30, 0, 10, 10] },
    lanes: { work: [0, 0, 50, 50] },
    edges: {
      ab: {
        points: [
          [10, 10],
          [28, 5],
        ],
      },
      kept: {
        points: [
          [0, 50],
          [50, 50],
        ],
      },
    },
  };
  const before = structuredClone(original);
  const nodes: LayoutResult["nodes"] = {
    a: [0, 20, 10, 10],
    b: [30, 0, 10, 10],
  };
  const routed = routeJointSketch(graph, original, nodes, [60, 60])!;
  expect(routed).not.toBeNull();
  expect(routed.edges.ab.points[0]).toEqual([10, 30]);
  expect(routed.edges.ab.points.at(-1)).toEqual([28, 5]);
  expect(
    routeIssues(
      { nodes: Object.entries(nodes).map(([id, box]) => ({ id, box })) },
      {
        from: {
          id: "a",
          kind: "node",
          point: [10, 30],
          sides: ["right", "bottom"],
        },
        to: { id: "b", kind: "node", point: [28, 5], sides: ["left"] },
      },
      routed.edges.ab,
    ),
  ).toEqual([]);
  expect(routed.edges.ab.label?.every(Number.isFinite)).toBe(true);
  expect(routed.edges.kept).toEqual(original.edges.kept);
  expect(routed.lanes).toEqual(original.lanes);
  expect(original).toEqual(before);
});

it("refuses missing ports, missing boxes and blocked terminals for fallback", () => {
  const graph = {
    nodes: [],
    lanes: [],
    edges: [{ id: "ab", from: "a", to: "b" }],
  };
  const original: LayoutResult = {
    nodes: { a: [0, 10, 10, 10], b: [40, 10, 10, 10] },
    edges: {
      ab: {
        points: [
          [10, 15],
          [40, 15],
        ],
      },
    },
    lanes: {},
  };
  expect(
    routeJointSketch(
      graph,
      { ...original, edges: {} },
      original.nodes,
      [60, 40],
    ),
  ).toBeNull();
  expect(
    routeJointSketch(graph, original, { a: original.nodes.a }, [60, 40]),
  ).toBeNull();
  expect(
    routeJointSketch(
      graph,
      original,
      { ...original.nodes, wall: [10, 10, 10, 10] },
      [60, 40],
    ),
  ).toBeNull();
});
