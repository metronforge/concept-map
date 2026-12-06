import { expect, test } from "vitest";
import { layout } from "../../../src/layout/index.js";
import { SourceMapSchema } from "../../../src/schema.js";
import type { LayoutEngine } from "../../../src/layout/types.js";

// Missing partition: automatic annotation placement receives a host measurer,
// but ignores its positioned node ink. Removing injection must fail clearance.
test("automatic arrow numbers avoid supplied node ink outside its box", async () => {
  const source = SourceMapSchema.parse({
    format: 3,
    id: "automatic-ink",
    title: "Automatic ink",
    layers: { service: { label: "Service" } },
    nodes: {
      a: { label: "Wide", layer: "service" },
      b: { label: "B", layer: "service" },
    },
    edges: { ab: { from: "a", to: "b" } },
    scenarios: [
      {
        id: "all",
        label: "All",
        display: { nodeBadges: false },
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
  const result = await layout(source, engine, {
    measureLabel: (text) => ({
      width: text === "Wide" ? 70 : 10,
      height: 80,
      left: text === "Wide" ? -100 : 0,
      ascent: 100,
    }),
  });
  const [x, y, , h] = result.nodes.a.box;
  const [cx, cy] = result.edges.ab.badge!;
  // Independent SVG anchor rule: x+10, untagged baseline y+h/2+4.5.
  const left = x - 90;
  const top = y + h / 2 + 4.5 - 100;
  const dx = Math.max(left - cx, 0, cx - left - 70);
  const dy = Math.max(top - cy, 0, cy - top - 80);
  expect(Math.hypot(dx, dy)).toBeGreaterThanOrEqual(8);
  expect(source).toEqual(before);
});
