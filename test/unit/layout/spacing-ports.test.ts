import { expect, test } from "vitest";
import { SourceMapSchema } from "../../../src/schema.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { check, layout } from "../../../src/layout/index.js";

// Both neighbours overlap a on the spacing axis in the engine drawing.
// Keeping their old slots on a crosses the branches when b and c swap.
for (const [direction, label] of [
  ["down", "A"],
  ["right", "A"],
  ["right", "AAAAAA"],
])
  test.each(["preferred", "required"])(
    `dagre ${direction}, ${label} keeps %s same rank and preferred spacing without a crossing`,
    async (strength) => {
      const source = SourceMapSchema.parse({
        format: 3,
        id: "fork",
        title: "Two branches",
        direction,
        layers: { work: { label: "Work" } },
        nodes: Object.fromEntries(
          ["a", "b", "c"].map((id) => [id, { label, layer: "work" }]),
        ),
        edges: { ab: { from: "a", to: "b" }, ac: { from: "a", to: "c" } },
        scenarios: [
          {
            id: "all",
            label: "All",
            steps: [
              {
                id: "show",
                title: "Show",
                text: "",
                show: ["a", "b", "c"],
                edges: ["ab", "ac"],
              },
            ],
          },
        ],
        layout: {
          hints: [
            { kind: "sameRank", nodes: ["b", "c"], strength },
            {
              kind: "equalSpacing",
              nodes: ["b", "a", "c"],
              axis: direction === "down" ? "x" : "y",
              strength: "preferred",
            },
          ],
        },
      });
      const drawing = await layout(source, dagreEngine);
      const report = check(source, drawing);
      expect(report.constraints.map((c) => c.holds)).toEqual([true, true]);
      expect(report.crossings.count).toBe(0);
      expect(report.hard).toBe(0);
    },
  );
