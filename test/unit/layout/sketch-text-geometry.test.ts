import { expect, test, vi } from "vitest";
import { SourceMapSchema } from "../../../src/schema.js";
import {
  buildProblem,
  problemGraph,
} from "../../../src/layout/build-problem.js";
import type { Measurer, LayoutResult } from "../../../src/layout/types.js";
import { routeSketch } from "../../../src/layout/sketch-route.js";
import { proposeJointSketch } from "../../../src/layout/propose-joint-sketch.js";
import { fontTableMeasurer } from "../../../src/layout/measure.js";
import { layoutNarrow } from "../../../src/layout/layout-narrow.js";
import { nodeTextAt } from "../../../src/layout/measured-node-text.js";
import { sketchGeometry } from "../../../src/layout/sketch-geometry.js";
import { sketchRankPlacement } from "../../../src/layout/relations/sketch-placement.js";
import { jointSketchPlacement } from "../../../src/layout/relations/joint-placement.js";
import { resolveMeasured } from "../../../src/layout/resolve-measured.js";
import { viewport } from "../../../src/schema/viewport.js";
import { atWidth } from "../../../src/layout/width.js";

// A negative bearing puts ink outside even a correctly sized box. These
// measurements are specific to the alternate label or the tag.
function fixture(kind: "label" | "tag") {
  const source = SourceMapSchema.parse({
    format: 3,
    id: "ink",
    title: "Outside the box",
    layers: { work: { label: "Work" } },
    nodes: {
      a: { label: "A", layer: "work" },
      b: { label: "B", layer: "work", tag: kind === "tag" ? "Ink" : undefined },
    },
    edges: {},
    scenarios: [
      {
        id: "alternate",
        label: "Alternate",
        nodeLabels: kind === "label" ? { b: "Ink" } : {},
        display: { nodeBadges: false },
        steps: [
          {
            id: "read",
            title: "Read",
            text: "",
            show: ["a", "b"],
            current: ["a"],
          },
        ],
      },
    ],
    layout: {
      hints: [
        { kind: "pin", node: "a", at: [30, 30], strength: "preferred" },
        { kind: "pin", node: "b", at: [106, 30], strength: "preferred" },
      ],
    },
  });
  const original: LayoutResult = {
    nodes: { a: [140, 12, 60, 36], b: [0, 12, 60, kind === "tag" ? 50 : 36] },
    lanes: {},
    edges: {},
  };
  return { source, original };
}

function host(left: (fontSize: number) => number): Measurer {
  return {
    name: "bearings",
    measure: (text, style) => ({
      width: 25,
      height: 10,
      ...(text === "Ink" ? { left: left(style.fontSize) } : {}),
    }),
  };
}

for (const kind of ["label", "tag"] as const) {
  for (const builder of ["preferred", "joint"] as const) {
    function gap(measurer: Measurer) {
      const { source, original } = fixture(kind);
      const saved = structuredClone(original);
      const problem = buildProblem(source, measurer.measure, false);
      const result =
        builder === "preferred"
          ? routeSketch(
              source,
              problem,
              problemGraph(problem),
              original,
              measurer,
            )
          : proposeJointSketch(source, problem, original, measurer).result;
      expect(original).toEqual(saved);
      const { a, b } = result.nodes;
      expect([a[2], b[2]]).toEqual([60, 60]);
      return b[0] - (a[0] + a[2]);
    }

    test(`${builder} placement leaves space for the ${kind} after reversing two pins`, () => {
      // The anchor is 10 units inside B. The ink starts 30 units to its left.
      expect(gap(host(() => -40)) - 30).toBeGreaterThanOrEqual(16);
    });

    test(`${builder} placement measures the ${kind} again at the narrow text floor`, () => {
      const metrics = host((size) => (size >= 20 ? -60 : 0));
      expect(gap(metrics)).toBe(16);
      const { source, original } = fixture(kind);
      const graph = problemGraph(buildProblem(source, metrics.measure, false));
      const map = resolveMeasured(source, graph, original, metrics);
      const narrow = atWidth(metrics, map, viewport(map.viewBox)[2] / 20);
      expect(gap(narrow) - 50).toBeGreaterThanOrEqual(16);
    });
  }
}

// The forward-arrow gap is enough for small overhangs. A larger one
// needs more space even on the rank axis, in either solver.
test.each([
  [-30, 64],
  [-90, 96],
])("rightward rank gap with a bearing of %i", (left, expected) => {
  const { source, original } = fixture("label");
  source.direction = "right";
  const metrics = host(() => left);
  const problem = buildProblem(source, metrics.measure, false);
  problem.edges = [{ id: "ab", from: "a", to: "b" }];
  original.nodes.a[0] = 0;
  original.nodes.b[0] = 180;
  const geometry = sketchGeometry(source, nodeTextAt(source, metrics));
  const text = geometry(original.nodes).text;
  const ranked = sketchRankPlacement(
    problem,
    original,
    false,
    undefined,
    text,
  )!;
  const joint = jointSketchPlacement(problem, original, undefined, text)!;
  for (const { a, b } of [ranked, joint.nodes])
    expect(b[0] - a[0] - a[2]).toBe(expected);
});

test("a converged narrow sketch keeps the enlarged scenario text clear", async () => {
  const { source, original } = fixture("label");
  const measure = vi
    .spyOn(fontTableMeasurer, "measure")
    .mockImplementation(host((size) => (size >= 20 ? -60 : 0)).measure);
  try {
    const result = await layoutNarrow(
      source,
      { layout: async () => original },
      8,
    );
    const { a, b } = result!.nodes;
    expect(viewport(result!.viewBox)[2] / 8).toBeGreaterThan(20);
    expect(b.box[0] - 50 - (a.box[0] + a.box[2])).toBeGreaterThanOrEqual(16);
  } finally {
    measure.mockRestore();
  }
});
