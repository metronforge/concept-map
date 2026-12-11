import { expect, test } from "vitest";
import { check, layout } from "../../../src/layout/index.js";
import type { LayoutEngine } from "../../../src/layout/types.js";
import { SourceMapSchema } from "../../../src/schema.js";

const source = SourceMapSchema.parse({
  format: 3,
  id: "same-rank-dimensions",
  title: "Same rank measured attachments",
  layers: { main: { label: "Main" } },
  nodes: {
    a: { label: "A", layer: "main" },
    b: { label: "B", layer: "main" },
  },
  layout: {
    hints: [{ kind: "sameRank", nodes: ["a", "b"], strength: "required" }],
  },
  scenarios: [
    { id: "s", label: "S", steps: [{ id: "one", title: "One", text: "" }] },
  ],
});

function proposal(extra: number, changedAxis: 0 | 1): LayoutEngine {
  return {
    async layout({ nodes }) {
      return {
        nodes: Object.fromEntries(
          nodes.map(({ id, width, height }, i) => [
            id,
            [
              128 * i,
              0,
              width + (i === 0 && changedAxis === 0 ? extra : 0),
              height + (i === 0 && changedAxis === 1 ? extra : 0),
            ],
          ]),
        ),
        lanes: {},
        edges: {},
      };
    },
  };
}

// The placement state takes box sizes from the measured problem, never from
// the engine: an inflated proposal is placed with the measured attachments.
test.each([0, 1] as const)(
  "same-rank repairs inflated attachments on axis %s",
  async (axis) => {
    for (const extra of [0, 12]) {
      const drawn = await layout(source, proposal(extra, axis), {
        intent: false,
      });
      expect(drawn.nodes.a.box.slice(2)).toEqual([60, 36]);
      expect(drawn.nodes.a.box[1]).toBe(drawn.nodes.b.box[1]);
      expect(check(source, drawn).hard).toBe(0);
    }
  },
);

test("free-edge rank placement also uses the measured attachments", async () => {
  const map = structuredClone(source);
  map.edges = { ab: { from: "a", to: "b" }, ba: { from: "b", to: "a" } };
  map.layout!.hints.unshift({ kind: "free", edge: "ba", strength: "required" });
  const engine: LayoutEngine = {
    async layout({ nodes, edges }) {
      return {
        nodes: Object.fromEntries(
          nodes.map(({ id, width, height }, i) => [
            id,
            [i ? 140 : 16, 16, width + 2, height],
          ]),
        ),
        edges: Object.fromEntries(
          edges.map(({ id }) => [
            id,
            id === "ab"
              ? {
                  points: [
                    [78, 25],
                    [140, 25],
                  ],
                }
              : {
                  points: [
                    [140, 43],
                    [78, 43],
                  ],
                },
          ]),
        ),
        lanes: {},
      };
    },
  };
  const drawn = await layout(map, engine, { intent: false });
  expect(drawn.nodes.a.box.slice(2)).toEqual([60, 36]);
  expect(drawn.nodes.b.box.slice(2)).toEqual([60, 36]);
  expect(drawn.nodes.a.box[1]).toBe(drawn.nodes.b.box[1]);
});
