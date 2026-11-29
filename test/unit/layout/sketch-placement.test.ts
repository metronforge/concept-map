import { expect, test } from "vitest";
import { sketchPlacement } from "../../../src/layout/relations/sketch-placement";
import type { LayoutProblem } from "../../../src/layout/problem";
import type { LayoutResult } from "../../../src/layout/types";

test("a preferred sketch proposal straightens arrows while retaining ranks and order", () => {
  const problem: LayoutProblem = {
    nodes: ["a", "b", "c", "d"].map((id) => ({ id, width: 20, height: 20 })),
    edges: [
      { id: "ab", from: "a", to: "b" },
      { id: "bc", from: "b", to: "c" },
    ],
    groups: [],
    constraints: [
      { kind: "direction", strength: "preferred", direction: "right" },
      { kind: "pin", strength: "preferred", node: "b", position: [110, 110] },
    ],
  };
  const original: LayoutResult = {
    nodes: {
      a: [0, 0, 20, 20],
      b: [100, 100, 20, 20],
      c: [200, 0, 20, 20],
      d: [100, 150, 20, 20],
    },
    edges: {},
    lanes: {},
  };
  const proposed = sketchPlacement(problem, original);
  expect(proposed).not.toBeNull();
  expect(proposed!.a[1] + 10).toBe(proposed!.b[1] + 10);
  expect(proposed!.b[1] + 10).toBe(proposed!.c[1] + 10);
  expect(proposed!.b[1] + 20).toBeLessThan(proposed!.d[1]);
  for (const id of ["a", "b", "c", "d"])
    expect(proposed![id][0]).toBe(original.nodes[id][0]);
});

test("a preferred sketch can reverse boxes in the same rank", () => {
  const problem: LayoutProblem = {
    nodes: ["a", "b", "c"].map((id) => ({ id, width: 20, height: 20 })),
    edges: [{ id: "ac", from: "a", to: "c" }],
    groups: [],
    constraints: [
      { kind: "direction", strength: "preferred", direction: "right" },
      { kind: "pin", strength: "preferred", node: "a", position: [10, 90] },
      { kind: "pin", strength: "preferred", node: "b", position: [10, 10] },
    ],
  };
  const original: LayoutResult = {
    nodes: { a: [0, 0, 20, 20], b: [0, 50, 20, 20], c: [100, 0, 20, 20] },
    edges: {},
    lanes: {},
  };
  const proposed = sketchPlacement(problem, original);
  expect(proposed).not.toBeNull();
  expect(proposed!.b[1] + proposed!.b[3]).toBeLessThan(proposed!.a[1]);
});
