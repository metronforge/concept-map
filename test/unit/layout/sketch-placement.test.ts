import { solveRelations } from "../../../src/layout/relations/solve";
import { crossRelations } from "../../../src/layout/relations/cross";
import { followSketchOrder } from "../../../src/layout/relations/sketch-order";
import { expect, test } from "vitest";
import {
  sketchPlacement,
  sketchRankPlacement,
} from "../../../src/layout/relations/sketch-placement";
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

test.each([0, 4])(
  "a sketch can reverse rank neighbours offset by %i",
  (offset) => {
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
      nodes: {
        a: [0, 0, 20, 20],
        b: [offset, 50, 20, 20],
        c: [100, 0, 20, 20],
      },
      edges: {},
      lanes: {},
    };
    const proposed = sketchPlacement(problem, original);
    expect(proposed).not.toBeNull();
    expect(proposed!.b[1] + proposed!.b[3]).toBeLessThan(proposed!.a[1]);
  },
);

test("boxes separated by a forward gap keep their order across the sketch rank", () => {
  const problem: LayoutProblem = {
    nodes: ["a", "b"].map((id) => ({ id, width: 20, height: 20 })),
    edges: [{ id: "ab", from: "a", to: "b" }],
    groups: [],
    constraints: [
      { kind: "pin", strength: "preferred", node: "a", position: [11, 10] },
      { kind: "pin", strength: "preferred", node: "b", position: [10, 10] },
    ],
  };
  const nodes: LayoutResult["nodes"] = {
    a: [0, 0, 20, 20],
    b: [0, 100, 20, 20],
  };
  const proposal = sketchPlacement(
    problem,
    { nodes, edges: {}, lanes: {} },
    0,
  )!;
  expect(proposal.a[0] - proposal.b[0]).toBeGreaterThanOrEqual(36);
  expect([proposal.a[1], proposal.b[1]]).toEqual([0, 100]);
});

test("a sketch can move the last box ahead of two neighbours in its rank", () => {
  const ids = ["a", "b", "c", "target"];
  const problem: LayoutProblem = {
    nodes: ids.map((id) => ({ id, width: 20, height: 20 })),
    edges: [{ id: "edge", from: "a", to: "target" }],
    groups: [],
    constraints: ["c", "a", "b"].map((node, i) => ({
      kind: "pin",
      strength: "preferred",
      node,
      position: [50 * i, 10],
    })),
  };
  const original: LayoutResult = {
    nodes: {
      a: [0, 0, 20, 20],
      b: [50, 0, 20, 20],
      c: [100, 0, 20, 20],
      target: [0, 100, 20, 20],
    },
    edges: {},
    lanes: {},
  };
  const nodes = sketchPlacement(problem, original, 0)!;
  expect(nodes.c[0] + 36).toBeLessThanOrEqual(nodes.a[0]);
  expect(nodes.a[0] + 36).toBeLessThanOrEqual(nodes.b[0]);
});

test("a required gap restores only the sketch pair in its cycle", () => {
  const ids = ["a", "b", "c", "d"];
  const nodes: LayoutResult["nodes"] = {
    a: [0, 0, 20, 20],
    b: [40, 0, 20, 20],
    c: [0, 100, 20, 20],
    d: [40, 100, 20, 20],
  };
  const problem: LayoutProblem = {
    nodes: ids.map((id) => ({ id, width: 20, height: 20 })),
    groups: [],
    edges: [],
    constraints: ids.map((node, i) => ({
      kind: "pin",
      strength: "preferred",
      node,
      position: [i % 2 ? 0 : 40, nodes[node][1]],
    })),
  };
  const system = crossRelations(problem, nodes, 16, 0);
  system.relations.push({
    id: "required-gap",
    from: "a",
    to: "b",
    kind: "minimum",
    gap: 1,
  });
  expect(
    followSketchOrder(problem, system, 0, 16)?.map((r) => [r.from, r.to]),
  ).toEqual([["b", "a"]]);
  expect(system.relations.map((r) => r.id)).toEqual(
    expect.arrayContaining(["separate.a:b", "required-gap", "sketch.d:c"]),
  );
  expect(solveRelations(system).status).toBe("determined");
});

test("a box without arrows follows its preferred cross-axis centre", () => {
  const problem: LayoutProblem = {
    nodes: [{ id: "a", width: 21, height: 20 }],
    edges: [],
    groups: [],
    constraints: [
      { kind: "pin", strength: "preferred", node: "a", position: [63.25, 30] },
    ],
  };
  const original: LayoutResult = {
    nodes: { a: [100, 200, 21, 20] },
    edges: {},
    lanes: {},
  };
  expect(sketchPlacement(problem, original, 0)?.a).toEqual([
    52.75, 200, 21, 20,
  ]);
});

test("rank placement respects forward gaps when pins request the reverse order", () => {
  const problem: LayoutProblem = {
    nodes: ["a", "b", "c"].map((id) => ({ id, width: 20, height: 20 })),
    edges: [{ id: "ab", from: "a", to: "b" }],
    groups: [],
    constraints: [
      { kind: "pin", strength: "preferred", node: "a", position: [10, 200] },
      { kind: "pin", strength: "preferred", node: "b", position: [10, 50] },
      { kind: "pin", strength: "preferred", node: "c", position: [100, 75] },
    ],
  };
  const original: LayoutResult = {
    nodes: { a: [0, 0, 20, 20], b: [0, 100, 20, 20], c: [90, 300, 20, 20] },
    edges: {},
    lanes: {},
  };
  const nodes = sketchRankPlacement(problem, original)!;
  expect(nodes.b[1] - nodes.a[1]).toBeGreaterThanOrEqual(84);
  expect(nodes.c).toEqual([90, 65, 20, 20]);
});

test("a preferred rank pin leaves room for the lane heading", () => {
  const problem: LayoutProblem = {
    nodes: [
      { id: "a", width: 20, height: 20, lane: "work" },
      { id: "b", width: 20, height: 20, lane: "work" },
    ],
    edges: [],
    groups: [{ id: "work", label: { width: 40, height: 12 } }],
    constraints: [
      { kind: "pin", strength: "preferred", node: "b", position: [70, 10] },
    ],
  };
  const original: LayoutResult = {
    nodes: { a: [10, 32, 20, 20], b: [60, 100, 20, 20] },
    edges: {},
    lanes: { work: [0, 0, 100, 140] },
  };
  expect(sketchRankPlacement(problem, original)?.b[1]).toBe(32);
});

test.each([
  [500, 80],
  [0, 10],
])(
  "a preferred cross-axis pin at %i keeps the box inside its lane at %i",
  (pin, expected) => {
    const problem: LayoutProblem = {
      nodes: [{ id: "a", width: 20, height: 20, lane: "work" }],
      edges: [],
      groups: [{ id: "work", label: { width: 40, height: 12 } }],
      constraints: [
        { kind: "pin", strength: "preferred", node: "a", position: [pin, 30] },
      ],
    };
    const original: LayoutResult = {
      nodes: { a: [20, 20, 20, 20] },
      edges: {},
      lanes: { work: [10, 0, 90, 100] },
    };
    expect(sketchPlacement(problem, original, 0)?.a[0]).toBe(expected);
  },
);

test("a conflicting rank member leaves the other sketch members aligned", () => {
  const nodes: LayoutResult["nodes"] = {
    a: [0, 0, 20, 20],
    b: [40, 100, 20, 20],
    c: [80, 200, 20, 40],
  };
  const problem: LayoutProblem = {
    nodes: Object.entries(nodes).map(([id, box]) => ({
      id,
      width: box[2],
      height: box[3],
    })),
    groups: [],
    edges: [{ id: "ab", from: "a", to: "b" }],
    constraints: Object.keys(nodes).map((node) => ({
      kind: "pin",
      strength: "preferred",
      node,
      position: [nodes[node][0], node === "c" ? 200.001 : 200],
    })),
  };
  const ranked = sketchRankPlacement(
    problem,
    { nodes, edges: {}, lanes: {} },
    true,
  )!;
  expect(ranked.b[1] - ranked.a[1]).toBeGreaterThanOrEqual(84);
  expect(ranked.a[1]).toBe(ranked.c[1]);
});
