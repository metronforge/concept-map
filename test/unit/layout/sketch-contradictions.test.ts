import { expect, test } from "vitest";
import { layout } from "../../../src/layout/index.js";
import type {
  LayoutEngine,
  UnsupportedHint,
} from "../../../src/layout/types.js";
import { source } from "./same-rank-fixture.js";

const engine: LayoutEngine = {
  async layout(graph) {
    return {
      nodes: Object.fromEntries(
        graph.nodes.map((node, i) => [
          node.id,
          [20, 40 + i * 150, node.width, node.height],
        ]),
      ),
      edges: Object.fromEntries(
        graph.edges.map((edge) => [
          edge.id,
          {
            points: [
              [30, 70],
              [30, 190],
            ],
          },
        ]),
      ),
      lanes: {},
    };
  },
};

test("a rank-group contradiction reports both pins and the forward arrow", async () => {
  const map = {
    ...source(),
    edges: { ab: { from: "a", to: "b" } },
    layout: {
      hints: [
        { kind: "pin", node: "a", at: [40, 100] },
        { kind: "pin", node: "b", at: [90, 100] },
      ],
    },
  };
  const calls: (readonly UnsupportedHint[])[] = [];
  await layout(map, engine, {
    onUnsupportedHints: (hints) => calls.push(hints),
  });
  expect(calls).toHaveLength(1);
  expect(calls[0]).toHaveLength(2);
  for (const [i, hint] of calls[0].entries()) {
    expect(hint).toMatchObject({
      kind: "pin",
      node: i ? "b" : "a",
      path: `layout.hints[${i}]`,
      reason: "contradiction",
    });
    expect(hint.conflicts).toEqual(
      expect.arrayContaining([
        "layout.hints[0]",
        "layout.hints[1]",
        "edges.ab",
      ]),
    );
  }
});

test("an order contradiction reports its pins and lane boundaries", async () => {
  const map = {
    ...source(),
    lanes: {
      first: { layer: "service", label: "First" },
      second: { layer: "service", label: "Second" },
    },
    nodes: {
      a: { ...source().nodes.a, lane: "first" },
      b: { ...source().nodes.b, lane: "second" },
    },
    layout: {
      hints: [
        { kind: "pin", node: "a", at: [250, 100] },
        { kind: "pin", node: "b", at: [50, 100] },
      ],
    },
  };
  const calls: (readonly UnsupportedHint[])[] = [];
  const lanes: LayoutEngine = {
    async layout(graph) {
      const drawing = await engine.layout(graph);
      drawing.nodes.b[0] = 210;
      drawing.lanes = { first: [0, 0, 100, 130], second: [200, 150, 100, 130] };
      return drawing;
    },
  };
  await layout(map, lanes, {
    onUnsupportedHints: (hints) => calls.push(hints),
  });
  expect(calls).toHaveLength(1);
  // Separate lane bounds also contradict the requested shared rank.
  expect(calls[0]).toHaveLength(4);
  for (const hint of calls[0]) {
    expect(hint.reason).toBe("contradiction");
    expect(hint.conflicts).toEqual(
      expect.arrayContaining([
        "layout.hints[0]",
        "layout.hints[1]",
        "lanes.first",
        "lanes.second",
      ]),
    );
  }
});
