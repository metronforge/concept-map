import { expect, test } from "vitest";
import { layout } from "../../../src/layout/index.js";
import { SourceMapSchema } from "../../../src/schema.js";
import type { LayoutEngine, LabelMeasurer } from "../../../src/layout/types.js";

// Missing partition: the final width pass drops positioned node ink, freezing
// a number that was clear at the preceding scale. Removing injection fails.
test("width refinement keeps numbers clear of host ink at the final scale", async () => {
  const height = 10;
  const source = SourceMapSchema.parse({
    format: 3,
    id: "width-ink",
    title: "Width ink",
    layers: { service: { label: "Service" } },
    nodes: {
      a: { label: "A", layer: "service" },
      b: { label: "B", layer: "service" },
    },
    edges: { ab: { from: "a", to: "b" } },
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
  const before = structuredClone(source);
  const engine: LayoutEngine = {
    async layout(graph) {
      return {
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
          },
        },
        lanes: {},
      };
    },
  };
  const measureLabel: LabelMeasurer = (text, style) => {
    const scale = style.fontSize / 12.5;
    return {
      width: (text === "Wide" ? 70 : 10) * scale,
      height: height * scale,
      left: text === "Wide" ? -50 * scale : 0,
      ascent: -20 * scale,
    };
  };
  for (const widthEm of [undefined, 40, 5]) {
    const result = await layout(source, engine, { widthEm, measureLabel });
    const [x, y, , h] = result.nodes.a.box;
    const [cx, cy] = result.edges.ab.badge!;
    const scale =
      Math.max(12.5, widthEm ? result.viewBox[0] / widthEm : 0) / 12.5;
    // Independent SVG anchor and circle/rectangle oracle, at final scale.
    // The negative ascent puts ink below the baseline, as host metrics allow.
    const left = x + 10 - 50 * scale;
    const top = y + h / 2 + 4.5 + 20 * scale;
    const dx = Math.max(left - cx, 0, cx - left - 70 * scale);
    const dy = Math.max(top - cy, 0, cy - top - height * scale);
    expect(Math.hypot(dx, dy), `width ${widthEm}`).toBeGreaterThanOrEqual(8);
  }
  expect(source).toEqual(before);
});
