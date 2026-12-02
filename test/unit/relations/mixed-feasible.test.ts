import { expect, it } from "vitest";
import {
  projectMixedFeasible,
  projectAffineFeasible,
} from "../../../src/layout/relations/mixed-feasible.js";
import { checkMixedFeasible } from "../../../src/layout/relations/check-mixed-feasible.js";
import { ratio, zero } from "../../../src/layout/relations/rational.js";
import type { LinearRelation } from "../../../src/layout/relations/linear.js";

const graph = {
  variables: ["a", "b"],
  edges: [
    { from: 0, to: 1, weight: 1 },
    { from: 1, to: 0, weight: -1 },
  ],
};
const row: LinearRelation = {
  kind: "linear",
  terms: [
    { variable: "a", coefficient: 1 },
    { variable: "b", coefficient: 2 },
  ],
  constant: 2,
};

it("constructs and independently checks fractional mixed points", () => {
  for (const edges of [graph.edges, [...graph.edges].reverse()]) {
    const input = { ...graph, edges };
    const point = projectMixedFeasible(input, [row], 100);
    expect(point).toEqual([ratio(1n), ratio(1n, 2n)]);
    expect(checkMixedFeasible(input, [row], point!)).toBe(true);
  }
});

it("charges input and projected rows, even rows carried without elimination", () => {
  const input = {
    ...graph,
    edges: [
      { from: 0, to: 1, weight: 1 },
      { from: 0, to: 2, weight: 2 },
    ],
  };
  // Two input bounds, one carried row after eliminating a, zero after b.
  expect(projectMixedFeasible(input, [], 2)).toBeNull();
  expect(projectMixedFeasible(input, [], 3)).toEqual([ratio(1n), ratio(2n)]);
  // Two input bounds + two oriented equality rows + one projected pair.
  expect(projectMixedFeasible(graph, [row], 4)).toBeNull();
  expect(projectMixedFeasible(graph, [row], 5)).toEqual([
    ratio(1n),
    ratio(1n, 2n),
  ]);
  for (const budget of [-1, 0.5, Infinity, NaN])
    expect(() => projectMixedFeasible(graph, [], budget)).toThrow();
});

it("keeps free coordinates, zero dimensions and constant constraints exact", () => {
  expect(projectMixedFeasible({ variables: [], edges: [] }, [], 0)).toEqual([]);
  expect(projectMixedFeasible({ ...graph, edges: [] }, [], 0)).toEqual([
    zero,
    zero,
  ]);
  const constant = { kind: "linear" as const, terms: [], constant: 1 };
  expect(
    projectMixedFeasible({ variables: [], edges: [] }, [constant], 2),
  ).toBeNull();
  expect(
    projectMixedFeasible(
      { ...graph, edges: [{ from: 1, to: 1, weight: 1 }] },
      [],
      1,
    ),
  ).toBeNull();
  const huge = {
    ...row,
    terms: [{ variable: "a", coefficient: 2n }],
    constant: 18014398509481985n,
  };
  const input = { ...graph, edges: [] };
  const point = projectMixedFeasible(input, [huge], 100)!;
  expect(point).toEqual([ratio(18014398509481985n, 2n), zero]);
  expect(checkMixedFeasible(input, [huge], point)).toBe(true);
});

it("restores reordered parameters and coupled affine directions", () => {
  const input = {
    variables: ["a", "b", "c"],
    edges: [
      { from: 0, to: 1, weight: 2 },
      { from: 1, to: 0, weight: -2 },
      { from: 0, to: 2, weight: 3 },
      { from: 0, to: 3, weight: 5 },
    ],
  };
  const q = (values: number[]) => values.map((v) => ratio(BigInt(v)));
  const point = projectAffineFeasible(
    input,
    q([0, 0, 0]),
    [q([1, 0, 1]), q([0, 1, 1])],
    100,
  )!;
  expect(point).toEqual(q([2, 3, 5]));
  expect(checkMixedFeasible(input, [], point)).toBe(true);
});

it("rejects changed values, rows, invalid rationals and malformed inputs", () => {
  const point = projectMixedFeasible(graph, [row], 100)!;
  expect(checkMixedFeasible(graph, [row], [zero, point[1]])).toBe(false);
  expect(checkMixedFeasible(graph, [{ ...row, constant: 3 }], point)).toBe(
    false,
  );
  expect(checkMixedFeasible(graph, [row], [])).toBe(false);
  for (const denominator of [0n, -1n])
    expect(
      checkMixedFeasible(
        graph,
        [row],
        [{ numerator: 1n, denominator }, point[1]],
      ),
    ).toBe(false);
  for (const input of [
    { ...graph, variables: ["a", "a"] },
    { ...graph, edges: [{ from: -1, to: 1, weight: 0 }] },
    { ...graph, edges: [{ from: 0, to: 3, weight: 0 }] },
    { ...graph, edges: [{ from: 0.5, to: 1, weight: 0 }] },
    { ...graph, edges: [{ from: 0, to: 1, weight: 0.5 }] },
  ]) {
    expect(checkMixedFeasible(input, [row], point)).toBe(false);
    expect(() => projectMixedFeasible(input, [row], 100)).toThrow();
  }
  for (const changed of [
    { ...row, terms: [{ variable: "missing", coefficient: 1 }] },
    { ...row, terms: [{ variable: "a", coefficient: 0.5 }] },
    { ...row, constant: Number.MAX_SAFE_INTEGER + 1 },
  ]) {
    expect(checkMixedFeasible(graph, [changed], point)).toBe(false);
    expect(() => projectMixedFeasible(graph, [changed], 100)).toThrow();
  }
});

it("rejects missing entries even for unconstrained coordinates", () => {
  expect(checkMixedFeasible({ ...graph, edges: [] }, [], Array(2))).toBe(false);
});
