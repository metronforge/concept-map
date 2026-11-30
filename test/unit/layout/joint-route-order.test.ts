import { expect, it } from "vitest";
import { routeJointSketch } from "../../../src/layout/route/joint-route.js";
import { routeBounds } from "../../../src/layout/route/channel-layout.js";
import type { LayoutResult } from "../../../src/layout/types.js";
import {
  buildProblem,
  problemGraph,
} from "../../../src/layout/build-problem.js";
import { elkEngine } from "../../../src/layout/elk.js";
import { fontTableMeasurer } from "../../../src/layout/measure.js";
import { jointSketchPlacement } from "../../../src/layout/relations/joint-placement.js";
import { safeSketch } from "../../../src/layout/sketch-safety.js";
import { bookMaps, sketchSource } from "../../../scripts/comparison/maps.mjs";

it.each(["right", "bottom", "left", "top"] as const)(
  "orders shared %s port slots toward moved targets",
  (side) => {
    const horizontal = side === "right" || side === "left";
    const reverse = side === "left" || side === "top";
    const transform = ([x, y]: number[]): [number, number] => {
      const along = reverse ? 200 - x : x;
      return horizontal ? [along, y] : [y, along];
    };
    const box = (x: number, y: number): [number, number, number, number] => {
      const [a, b] = transform([reverse ? x + 40 : x, y]);
      return [a, b, 40, 40];
    };
    const original: LayoutResult = {
      nodes: { a: box(20, 60), b: box(140, 20), c: box(140, 140) },
      lanes: {},
      edges: {
        ab: { points: [transform([60, 70]), transform([140, 40])] },
        ca: { points: [transform([140, 160]), transform([60, 90])] },
      },
    };
    const nodes = { a: original.nodes.a, b: box(140, 140), c: box(140, 20) };
    const graph = {
      nodes: [],
      lanes: [],
      edges: [
        { id: "ab", from: "a", to: "b" },
        { id: "ca", from: "c", to: "a" },
      ],
    };
    const before = structuredClone({ original, nodes });
    const routed = routeJointSketch(graph, original, nodes, [280, 240])!;
    expect(routed).not.toBeNull();
    expect(routed.edges.ab.points[0]).toEqual(transform([60, 90]));
    expect(routed.edges.ca.points.at(-1)).toEqual(transform([60, 70]));
    expect(routed.nodes).toEqual(nodes);
    expect({ original, nodes }).toEqual(before);
  },
);

it("routes the certified ELK multi-request sketch safely at both widths", async () => {
  const manual = bookMaps().find((map) => map.id === "4-3")!.manual;
  const source = sketchSource(manual);
  const problem = buildProblem(source, fontTableMeasurer.measure);
  const graph = problemGraph(problem);
  const original = await elkEngine.place!(problem);
  const placement = jointSketchPlacement(problem, original)!;
  const before = structuredClone({ original, placement });
  const routed = routeJointSketch(
    graph,
    original,
    placement.nodes,
    routeBounds(placement.nodes),
    problem.constraints,
  )!;
  expect(routed).not.toBeNull();
  expect(routed.nodes).toEqual(placement.nodes);
  expect(safeSketch(source, graph, original, routed, fontTableMeasurer)).toBe(
    true,
  );
  expect(
    safeSketch(source, graph, original, routed, fontTableMeasurer, {
      measurer: fontTableMeasurer,
      widthEm: 39,
    }),
  ).toBe(true);
  expect({ original, placement }).toEqual(before);
});

it.each([
  ["external offsets", [62, 70], [60, 90], false],
  ["corner ports", [60, 60], [60, 90], false],
  ["equal target centres", [60, 70], [60, 90], true],
] as const)(
  "preserves %s when ordering side slots",
  (_, first, second, tied) => {
    const original: LayoutResult = {
      nodes: {
        a: [20, 60, 40, 40],
        b: [140, 20, 40, 40],
        c: [140, 140, 40, 40],
      },
      lanes: {},
      edges: {
        ab: { points: [[...first], [140, 40]] },
        ac: { points: [[...second], [140, 160]] },
      },
    };
    const graph = {
      nodes: [],
      lanes: [],
      edges: [
        { id: "ab", from: "a", to: "b" },
        { id: "ac", from: "a", to: "c" },
      ],
    };
    const nodes: LayoutResult["nodes"] = {
      a: original.nodes.a,
      b: [140, 140, 40, 40],
      c: [tied ? 200 : 140, tied ? 140 : 20, 40, 40],
    };
    const before = structuredClone({ original, nodes });
    const routed = routeJointSketch(graph, original, nodes, [280, 240])!;
    expect(routed).not.toBeNull();
    expect(routed.edges.ab.points[0]).toEqual(first);
    expect(routed.edges.ac.points[0]).toEqual(second);
    expect({ original, nodes }).toEqual(before);
  },
);
