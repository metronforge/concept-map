import { expect, test } from "vitest";
import { check, layout } from "../../src/layout/index.js";
import { dagreEngine } from "../../src/layout/dagre.js";
import { SourceMapSchema } from "../../src/schema.js";
import { polylines } from "../../src/layout/stages/paths.js";

const source = {
  format: 3,
  id: "fork",
  title: "Fork",
  layers: { main: { label: "Main" } },
  nodes: {
    start: { label: "Start", layer: "main" },
    left: { label: "Left", layer: "main" },
    right: { label: "Right", layer: "main" },
  },
  edges: {
    a: { from: "start", to: "left" },
    b: { from: "start", to: "right" },
  },
  scenarios: [
    {
      id: "run",
      label: "Run",
      steps: [
        {
          id: "all",
          title: "All",
          text: "",
          show: ["start", "left", "right"],
          edges: ["a", "b"],
        },
      ],
    },
  ],
};

function slanted(drawing: Awaited<ReturnType<typeof layout>>) {
  return Object.values(drawing.edges).flatMap((edge) =>
    polylines(edge.path).flatMap((line) =>
      line.slice(1).filter(([x, y], i) => x !== line[i][0] && y !== line[i][1]),
    ),
  ).length;
}

test.each(["down", "right"] as const)(
  "routes a Dagre fork right-angled (%s)",
  async (direction) => {
    const ordinary = await layout({ ...source, direction }, dagreEngine);
    const input = SourceMapSchema.parse({
      ...source,
      direction,
      layout: { routing: "right-angled" },
    });
    const result = await layout(input, dagreEngine);
    expect(slanted(ordinary)).toBeGreaterThan(0);
    expect(slanted(result)).toBe(0);
    expect(result.nodes).toEqual(ordinary.nodes);
    expect(check(input, result).hard).toBe(0);
  },
);
