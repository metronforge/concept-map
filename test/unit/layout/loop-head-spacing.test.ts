import { expect, test } from "vitest";
import { separateLoopPorts } from "../../../src/layout/separate-loop-ports.js";
import type { LayoutGraph, LayoutResult } from "../../../src/layout/types.js";

function threeLoops(blocked: boolean) {
  const nodes: LayoutResult["nodes"] = { call: [0, 0, 72, 36] };
  if (blocked) {
    nodes.left = [-40, 0, 28, 36];
    nodes.top = [0, -40, 72, 28];
    nodes.bottom = [0, 48, 72, 28];
  }
  const edges = [1, 2, 3].map((n) => ({
    id: `loop${n}`,
    from: "call",
    to: "call",
  }));
  const graph: LayoutGraph = {
    nodes: Object.keys(nodes).map((id) => ({ id, width: 72, height: 36 })),
    edges,
    lanes: [],
  };
  const original: LayoutResult = {
    nodes,
    lanes: {},
    edges: Object.fromEntries(
      edges.map(({ id }, i) => {
        const depth = 96 + 24 * i;
        return [
          id,
          {
            points: [
              [72, 12],
              [depth, 12],
              [depth, 24],
              [72, 24],
            ],
          },
        ];
      }),
    ),
  };
  return Object.values(separateLoopPorts(graph, original, new Set()).edges).map(
    ({ points }) => points.at(-1),
  );
}

test("moves a loop to a free side before reducing its head spacing", () => {
  expect(threeLoops(false)).toEqual([
    [72, 24],
    [72, 32],
    [0, 27],
  ]);
});

test("uses the largest even gap when the other sides are blocked", () => {
  expect(threeLoops(true)).toEqual([
    [72, 22],
    [72, 27],
    [72, 32],
  ]);
});
