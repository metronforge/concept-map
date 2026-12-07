import { expect, it } from "vitest";
import { classifyMixed } from "../../../src/layout/relations/mixed-classify.js";
import { checkMixedResult } from "../../../src/layout/relations/check-mixed-result.js";
import { ratio, zero } from "../../../src/layout/relations/rational.js";
import type { LinearRelation } from "../../../src/layout/relations/linear.js";

const graph = {
  variables: ["a", "b"],
  edges: [
    { from: 0, to: 1, weight: 0 },
    { from: 0, to: 2, weight: 0 },
  ],
};
const sum = (constant: number): LinearRelation => ({
  kind: "linear",
  terms: graph.variables.map((variable) => ({ variable, coefficient: 1 })),
  constant,
});

it("certifies all three mixed statuses in either input order", () => {
  for (const edges of [graph.edges, [...graph.edges].reverse()]) {
    const input = { ...graph, edges };
    for (const [constant, status] of [
      [0, "determined"],
      [1, "underdetermined"],
      [-1, "contradictory"],
    ] as const) {
      const rows = [sum(constant)];
      const result = classifyMixed(input, rows, 100)!;
      expect(result.status).toBe(status);
      expect(checkMixedResult(input, rows, result)).toBe(true);
      expect(checkMixedResult(input, [sum(constant + 2)], result)).toBe(false);
    }
  }
});

const six = (() => {
  const variables = Array.from({ length: 6 }, (_, i) => `x${i}`);
  return {
    graph: {
      variables,
      edges: variables.map((_, i) => ({ from: 0, to: i + 1, weight: 0 })),
    },
    rows: [
      {
        kind: "linear" as const,
        terms: variables.map((variable) => ({ variable, coefficient: 1 })),
        constant: 0,
      },
    ],
  };
})();

it("does not infer uniqueness or contradiction from exhausted searches", () => {
  for (const constant of [-1, 0, 1])
    expect(classifyMixed(graph, [sum(constant)], 0)).toBeNull();
  // Six nonnegative coordinates summing to 0: feasibility needs 23 rows, the
  // signed fixedness searches of a full classification need 26 (measured).
  expect(classifyMixed(six.graph, six.rows, 23)).toBeNull();
  expect(classifyMixed(six.graph, six.rows, 26)?.status).toBe("determined");
  for (const budget of [-1, 0.5, Infinity, NaN])
    expect(() => classifyMixed(graph, [], budget)).toThrow(RangeError);
});

it("requires every fixed-coordinate proof and rejects changed points", () => {
  const result = classifyMixed(graph, [sum(0)], 100)!;
  expect(result.status).toBe("determined");
  if (result.status !== "determined") throw new Error("Expected uniqueness");
  expect(result.point).toEqual([zero, zero]);
  expect(result.fixed).toHaveLength(2);
  expect(checkMixedResult(graph, [sum(0)], { ...result, fixed: [] })).toBe(
    false,
  );
  expect(
    checkMixedResult(graph, [sum(0)], {
      ...result,
      fixed: [result.fixed[0], result.fixed[0]],
    }),
  ).toBe(false);
  expect(
    checkMixedResult(graph, [sum(0)], { ...result, point: [ratio(1n), zero] }),
  ).toBe(false);
});

it("rejects identical motion points and altered Farkas weights", () => {
  const moving = classifyMixed(graph, [sum(1)], 100)!;
  if (moving.status !== "underdetermined") throw new Error("Expected motion");
  expect(
    checkMixedResult(graph, [sum(1)], {
      ...moving,
      values: [moving.values[0], moving.values[0]],
    }),
  ).toBe(false);
  const conflict = classifyMixed(graph, [sum(-1)], 100)!;
  if (conflict.status !== "contradictory") throw new Error("Expected conflict");
  expect(
    checkMixedResult(graph, [sum(-1)], {
      ...conflict,
      proof: { ...conflict.proof, equalities: [zero] },
    }),
  ).toBe(false);
  expect(checkMixedResult(graph, [], null!)).toBe(false);
  expect(checkMixedResult(graph, [], { status: "unknown" } as never)).toBe(
    false,
  );
});

it("classifies empty and fractional systems without rounding", () => {
  const empty = { variables: [], edges: [] };
  expect(classifyMixed(empty, [], 0)).toEqual({
    status: "determined",
    point: [],
    fixed: [],
  });
  const rows: LinearRelation[] = [
    {
      kind: "linear",
      terms: [{ variable: "a", coefficient: 2 }],
      constant: 1,
    },
  ];
  const input = { variables: ["a"], edges: [] };
  const result = classifyMixed(input, rows, 20)!;
  expect(result.status).toBe("determined");
  if (result.status === "determined")
    expect(result.point).toEqual([ratio(1n, 2n)]);
  expect(checkMixedResult(input, rows, result)).toBe(true);
});
