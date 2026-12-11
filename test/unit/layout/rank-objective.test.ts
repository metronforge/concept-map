import { expect, test } from "vitest";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { check, layout } from "../../../src/layout/index.js";
import { SourceMapSchema } from "../../../src/schema.js";

test("rank keeps required pins exactly while the cross-axis objective moves boxes", async () => {
  const source = SourceMapSchema.parse({
    format: 3,
    id: "rank-objective",
    title: "Rank objective",
    direction: "down",
    layers: { main: { label: "Main" } },
    nodes: {
      a: { label: "A", layer: "main" },
      b: { label: "B", layer: "main" },
    },
    edges: { e: { from: "a", to: "b" } },
    layout: {
      hints: [{ kind: "pin", strength: "required", node: "a", at: [130, 38] }],
    },
    scenarios: [
      { id: "s", label: "S", steps: [{ id: "p", title: "P", text: "" }] },
    ],
  });
  const drawing = await layout(source, dagreEngine, { intent: false });
  const [x, y, width, height] = drawing.nodes.a.box;
  expect([x + width / 2, y + height / 2]).toEqual([130, 38]);
  expect(check(source, drawing).hard).toBe(0);
});
