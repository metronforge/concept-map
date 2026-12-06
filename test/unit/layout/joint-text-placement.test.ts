import { expect, test } from "vitest";
import { resolveJointSketch } from "../../../src/layout/resolve-joint-sketch.js";
import { layoutGraph } from "../../../src/layout/graph.js";
import { SourceMapSchema } from "../../../src/schema.js";
import type { LayoutResult, LabelMeasurer } from "../../../src/layout/types.js";

// Missing partitions: joint-sketch raw placement and final-width refinement
// drop host scenario ink. The unlabelled route catches missing initial bounds;
// the labelled route grows during reservation and catches missing final bounds.
test.each(
  [
    { height: 80, bearing: -100, ascent: 100, label: undefined },
    { height: 40, bearing: -50, ascent: -20, label: "Edge label" },
  ].flatMap((metrics) =>
    [undefined, 10000, 5].map((widthEm) => ({ ...metrics, widthEm })),
  ),
)(
  "joint sketch numbers avoid host scenario ink: %j",
  ({ height, bearing, ascent, label, widthEm }) => {
    const source = SourceMapSchema.parse({
      format: 3,
      id: "width-ink",
      title: "Width ink",
      layers: { service: { label: "Service" } },
      nodes: {
        a: { label: "A", layer: "service" },
        b: { label: "B", layer: "service" },
      },
      edges: { ab: { from: "a", to: "b", label } },
      scenarios: [
        {
          id: "all",
          label: "All",
          display: { nodeBadges: false },
          nodeLabels: { a: "Wide" },
          steps: [
            {
              id: "show",
              title: "Show",
              text: "",
              show: ["a", "b"],
              edges: ["ab"],
            },
          ],
        },
      ],
    });
    const measureLabel: LabelMeasurer = (text, style) => {
      const scale = style.fontSize / 12.5;
      return {
        width: (text === "Wide" ? 70 : text.length * 10) * scale,
        height: height * scale,
        left: text === "Wide" ? bearing * scale : 0,
        ascent: ascent * scale,
      };
    };
    const measurer = { name: "host", measure: measureLabel };
    const graph = layoutGraph(source, measureLabel);
    const placement: LayoutResult = {
      nodes: Object.fromEntries(
        graph.nodes.map((node, i) => [
          node.id,
          [100, 100 + i * 200, node.width, node.height],
        ]),
      ),
      edges: {
        ab: {
          points: [
            [100, 118],
            [20, 118],
            [20, 100],
            [100, 100],
            [100, 300],
          ],
          ...(label ? { labelAt: [20, 100] as [number, number] } : {}),
        },
      },
      lanes: {},
    };
    const inputs = structuredClone({ source, graph, placement });
    const result = resolveJointSketch(
      source,
      graph,
      placement,
      measurer,
      widthEm,
    );
    const [x, y, , h] = result.nodes.a.box;
    const [cx, cy] = result.edges.ab.badge!;
    const scale =
      Math.max(12.5, widthEm ? result.viewBox[0] / widthEm : 0) / 12.5;
    // Independent SVG anchor and circle/rectangle oracle, at final scale.
    const left = x + 10 + bearing * scale;
    const top = y + h / 2 + 4.5 - ascent * scale;
    const dx = Math.max(left - cx, 0, cx - left - 70 * scale);
    const dy = Math.max(top - cy, 0, cy - top - height * scale);
    expect(Math.hypot(dx, dy), `width ${widthEm}`).toBeGreaterThanOrEqual(8);
    expect({ source, graph, placement }).toEqual(inputs);
  },
);
