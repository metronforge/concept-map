import { ResolvedMapSchema, SourceMapSchema } from "../../../src/schema.js";
import * as joint from "../../../src/layout/relations/joint-preferences.js";
import { expect, test, vi } from "vitest";
import { check, layout } from "../../../src/layout/index.js";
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

test("a sketch rank conflict reports proposal-local pins and the forward arrow", async () => {
  const map = {
    ...source(),
    edges: { ab: { from: "a", to: "b" } },
    layout: {
      hints: [
        { kind: "pin", node: "a", at: [40, 100] },
        { kind: "pin", node: "b", at: [170, 100] },
      ],
    },
  };
  const original = SourceMapSchema.parse(map);
  // Both centres are attained on the declared tick grid at a common top y
  // with disjoint boxes. The arrow can run horizontally; source does not
  // require the engine's conditional forward rank gap.
  const witness = ResolvedMapSchema.parse({
    ...original,
    viewBox: [230, 160],
    nodes: {
      a: { ...original.nodes.a, box: [10, 82, 60, 36] },
      b: { ...original.nodes.b, box: [140, 82, 60, 36] },
    },
    edges: {
      ab: { ...original.edges.ab, path: "M70,100 L140,100", badge: [100, 100] },
    },
  });
  const report = check(original, witness);
  expect(report.hard).toBe(0);
  expect(report.constraints.map(({ holds }) => holds)).toEqual([null, null]);
  const calls: (readonly UnsupportedHint[])[] = [];
  const propose = vi.spyOn(joint, "jointSketchProblem");
  try {
    await layout(map, engine, {
      onUnsupportedHints: (hints) => calls.push(hints),
    });
    expect(propose).toHaveBeenCalled();
  } finally {
    propose.mockRestore();
  }
  expect(calls).toHaveLength(1);
  expect(calls[0]).toHaveLength(2);
  for (const [i, hint] of calls[0].entries()) {
    expect(hint).toMatchObject({
      kind: "pin",
      node: i ? "b" : "a",
      path: `layout.hints[${i}]`,
      reason: "unsupported",
      message: expect.stringContaining("sketch proposal"),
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

test("a sketch order conflict reports its pins and proposed lane boundaries", async () => {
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
  // The checked proposal cycles name both generated lane bounds.
  expect(calls[0]).toHaveLength(4);
  for (const hint of calls[0]) {
    expect(hint.reason).toBe("unsupported");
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
