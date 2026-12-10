import { expect, test } from "vitest";
import { layout } from "../../../src/layout/index.js";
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

test.each([0, 1] as const)(
  "same-rank cannot admit inflated attachment axis %s",
  async (axis) => {
    const accepted = await layout(source, proposal(0, axis), { intent: false });
    expect(accepted.nodes.a.box.slice(2)).toEqual([60, 36]);
    expect(accepted.nodes.a.box[1]).toBe(accepted.nodes.b.box[1]);
    await expect(
      layout(source, proposal(12, axis), { intent: false }),
    ).rejects.toMatchObject({
      kind: "result-rejected",
      constraint: "sameRank",
    });
  },
);

test("free-edge rank placement also refuses unapproved attachment dimensions", async () => {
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
  await expect(layout(map, engine, { intent: false })).rejects.toMatchObject({
    kind: "result-rejected",
    constraint: "sameRank",
  });
});
