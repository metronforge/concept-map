import { expect, test, vi } from "vitest";
import { SourceMapSchema } from "../../../src/schema.js";
import { viewport } from "../../../src/schema/viewport.js";
import {
  buildProblem,
  problemGraph,
} from "../../../src/layout/build-problem.js";
import { fontTableMeasurer } from "../../../src/layout/measure.js";
import { layoutNarrow } from "../../../src/layout/layout-narrow.js";
import { nodeTextAt } from "../../../src/layout/measured-node-text.js";
import { sketchGeometry } from "../../../src/layout/sketch-geometry.js";
import { routeBounds } from "../../../src/layout/route/channel-layout.js";
import { routeMoved } from "../../../src/layout/route/channel-moved.js";
import { proposeJointSketch } from "../../../src/layout/propose-joint-sketch.js";
import { resolveMeasured } from "../../../src/layout/resolve-measured.js";
import { routeSketch } from "../../../src/layout/sketch-route.js";
import { polylines } from "../../../src/layout/stages/paths.js";
import type { Vec } from "../../../src/layout/stages/plane.js";
import type { LayoutResult, Measurer } from "../../../src/layout/types.js";
import { atWidth } from "../../../src/layout/width.js";

function sample(kind: "label" | "tag") {
  const source = SourceMapSchema.parse({
    format: 3,
    id: "ink",
    title: "A clear path",
    layers: { work: { label: "Work" } },
    nodes: {
      a: { label: "A", layer: "work" },
      b: { label: "B", layer: "work" },
      c: { label: "C", layer: "work", tag: kind === "tag" ? "Ink" : undefined },
    },
    edges: { ab: { from: "a", to: "b" } },
    scenarios: [
      {
        id: "alternate",
        label: "Alternate",
        nodeLabels: kind === "label" ? { c: "Ink" } : {},
        display: { nodeBadges: false },
        steps: [
          {
            id: "read",
            title: "Read",
            text: "",
            show: ["a", "b", "c"],
            current: ["a"],
          },
        ],
      },
    ],
    layout: {
      hints: [
        { kind: "pin", node: "a", at: [30, 30], strength: "preferred" },
        { kind: "pin", node: "b", at: [30, 290], strength: "preferred" },
        { kind: "pin", node: "c", at: [100, 140], strength: "preferred" },
      ],
    },
  });
  const original: LayoutResult = {
    nodes: {
      a: [0, 12, 60, 36],
      b: [0, 272, 60, 36],
      c: [70, 115, 60, kind === "tag" ? 50 : 36],
    },
    edges: {
      ab: {
        points: [
          [30, 48],
          [30, 72],
          [10, 72],
          [10, 90],
          [30, 90],
          [30, 200],
          [10, 200],
          [10, 220],
          [30, 220],
          [30, 272],
        ],
      },
    },
    lanes: {},
  };
  return { source, original };
}

function metrics(minimum: number): Measurer {
  return {
    name: "bearings",
    measure: (text, style) => ({
      width: 25,
      height: 10,
      ascent: 8,
      left: text === "Ink" && style.fontSize >= minimum ? -60 : 0,
    }),
  };
}

// The text anchor sits ten units inside C. Its negative bearing puts
// the ink 50 units to the left, across the direct path between A and B.
function expectClear(
  { a, b, c }: LayoutResult["nodes"],
  points: Vec[],
  tag: boolean,
) {
  expect(points[0]).toEqual([a[0] + a[2] / 2, a[1] + a[3]]);
  expect(points.at(-1)).toEqual([b[0] + b[2] / 2, b[1]]);
  expect(points.length).toBeLessThan(10);
  const left = c[0] - 50,
    top = c[1] + (tag ? 32 : c[3] / 2 + 4.5) - 8;
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1],
      [u, v] = points[i];
    expect(x === u || y === v).toBe(true);
    expect(
      Math.max(x, u) < left ||
        Math.min(x, u) > left + 25 ||
        Math.max(y, v) < top ||
        Math.min(y, v) > top + 10,
    ).toBe(true);
  }
}

for (const kind of ["label", "tag"] as const) {
  for (const builder of ["preferred", "joint"] as const) {
    const { source, original } = sample(kind);
    function draw(host: Measurer) {
      const problem = buildProblem(source, host.measure, false);
      const result =
        builder === "preferred"
          ? routeSketch(source, problem, problemGraph(problem), original, host)
          : proposeJointSketch(source, problem, original, host).result;
      return [result.nodes, result.edges.ab.points, kind === "tag"] as const;
    }

    test(`${builder} routes around an overhanging ${kind} at natural size`, () => {
      expectClear(...draw(metrics(0)));
    });

    test(`${builder} changes the path only when the enlarged ${kind} reaches it`, () => {
      const host = metrics(20);
      const [, direct] = draw(host);
      expect(direct).toHaveLength(2);
      const graph = problemGraph(buildProblem(source, host.measure, false));
      const map = resolveMeasured(source, graph, original, host);
      const narrow = atWidth(host, map, viewport(map.viewBox)[2] / 20);
      expectClear(...draw(narrow));
    });
  }
}

test("moving a third box's text over an arrow reroutes it even with both ports fixed", () => {
  const { source, original } = sample("label");
  const host = metrics(0);
  const graph = {
    ...problemGraph(buildProblem(source, host.measure, false)),
    geometry: sketchGeometry(source, nodeTextAt(source, host)),
  };
  original.nodes.c[0] = 150;
  original.edges.ab.points = [
    [30, 48],
    [30, 272],
  ];
  const nodes: LayoutResult["nodes"] = {
    ...original.nodes,
    c: [70, 115, 60, 36],
  };
  const result = routeMoved(graph, original, nodes, routeBounds(nodes))!;
  expectClear(result.nodes, result.edges.ab.points, false);
  expect(original.edges.ab.points).toHaveLength(2);
});

test("a converged narrow layout routes around the enlarged scenario label", async () => {
  const { source, original } = sample("label");
  const spy = vi
    .spyOn(fontTableMeasurer, "measure")
    .mockImplementation(metrics(20).measure);
  try {
    const result = await layoutNarrow(
      source,
      { layout: async () => original },
      6,
    );
    expect(viewport(result!.viewBox)[2] / 6).toBeGreaterThanOrEqual(20);
    const { a, b, c } = result!.nodes;
    expectClear(
      { a: a.box, b: b.box, c: c.box },
      polylines(result!.edges.ab.path)[0],
      false,
    );
  } finally {
    spy.mockRestore();
  }
});
