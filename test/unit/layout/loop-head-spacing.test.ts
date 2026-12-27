import { expect, test } from "vitest";
import { separateLoopPorts } from "../../../src/layout/separate-loop-ports.js";
import type { LayoutGraph, LayoutResult } from "../../../src/layout/types.js";

function threeLoops(blocked: boolean, height = 36) {
  const nodes: LayoutResult["nodes"] = { call: [0, 0, 72, height] };
  if (blocked) {
    nodes.left = [-40, 0, 28, 36];
    nodes.top = [0, -40, 72, 28];
    nodes.bottom = [0, height + 12, 72, 28];
  }
  const edges = [1, 2, 3].map((n) => ({
    id: `loop${n}`,
    from: "call",
    to: "call",
  }));
  const graph: LayoutGraph = {
    nodes: Object.entries(nodes).map(([id, [, , width, height]]) => ({
      id,
      width,
      height,
    })),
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
              [72, height / 3],
              [depth, height / 3],
              [depth, (2 * height) / 3],
              [72, (2 * height) / 3],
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

test("keeps ports separate when the side is shorter than an arrowhead", () => {
  expect(threeLoops(true, 6)).toEqual([
    [72, 4],
    [72, 4.5],
    [72, 5],
  ]);
});
