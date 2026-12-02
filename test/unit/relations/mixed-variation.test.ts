import { expect, it } from "vitest";
import { projectMixedVariation } from "../../../src/layout/relations/mixed-variation.js";
import { checkMixedVariation } from "../../../src/layout/relations/check-mixed-variation.js";
import { ratio, zero } from "../../../src/layout/relations/rational.js";
import type { LinearRelation } from "../../../src/layout/relations/linear.js";

const graph = {
  variables: ["a", "b", "c"],
  edges: [
    { from: 0, to: 1, weight: 0 },
    { from: 0, to: 2, weight: 0 },
    { from: 0, to: 3, weight: 0 },
  ],
};
const row: LinearRelation = {
  kind: "linear",
  terms: [
    { variable: "a", coefficient: 1 },
    { variable: "b", coefficient: 1 },
    { variable: "c", coefficient: -1 },
  ],
  constant: 0,
};
const first = [zero, zero, zero];

it("finds coupled motion when neither signed basis line is feasible", () => {
  const rows = [
    {
      ...row,
      terms: row.terms.map((t) => ({ ...t, coefficient: -t.coefficient })),
    },
  ];
  // a = c - b has basis (-1,1,0), (1,0,1); target b needs both.
  for (const edges of [graph.edges, [...graph.edges].reverse()]) {
    const input = { ...graph, edges };
    const second = projectMixedVariation(input, rows, first, 100, 1);
    expect(second).not.toBeNull();
    expect(second![1].numerator).toBeGreaterThan(0n);
    expect(checkMixedVariation(input, rows, [first, second!], 1)).toBe(true);
  }
});

it("caps a signed step at the exact fractional slack", () => {
  const input = { variables: ["a"], edges: [{ from: 1, to: 0, weight: -1 }] };
  const start = [ratio(3n, 4n)];
  const second = projectMixedVariation(input, [], start, 0)!;
  expect(second).toEqual([ratio(1n)]);
  expect(checkMixedVariation(input, [], [start, second])).toBe(true);
});

it("leaves fixedness and budget misses undecided", () => {
  expect(projectMixedVariation(graph, [row], first, 0, 1)).toBeNull();
  const fixed = {
    ...row,
    terms: row.terms.map((t) => ({ ...t, coefficient: 1 })),
  };
  expect(projectMixedVariation(graph, [fixed], first, 100)).toBeNull();
  expect(
    projectMixedVariation({ variables: [], edges: [] }, [], [], 100),
  ).toBeNull();
  for (const budget of [-1, 0.5, Infinity, NaN])
    expect(() => projectMixedVariation(graph, [row], first, budget)).toThrow();
});

it("checks two original feasible points and the requested coordinate", () => {
  const second = [ratio(1n), zero, ratio(1n)];
  expect(checkMixedVariation(graph, [row], [first, second])).toBe(true);
  expect(checkMixedVariation(graph, [row], [first, second], 1)).toBe(false);
  expect(checkMixedVariation(graph, [row], [first, first])).toBe(false);
  expect(
    checkMixedVariation(graph, [row], [first, [ratio(1n), zero, zero]]),
  ).toBe(false);
  expect(
    checkMixedVariation(graph, [row], [first, [ratio(-1n), zero, ratio(-1n)]]),
  ).toBe(false);
  expect(checkMixedVariation(graph, [row], [first, Array(3)])).toBe(false);
  expect(checkMixedVariation(graph, [row], [first])).toBe(false);
  expect(
    checkMixedVariation(graph, [], [[ratio(0n, 2n), zero, zero], first]),
  ).toBe(false);
  for (const coordinate of [-1, 3, 0.5, NaN]) {
    expect(checkMixedVariation(graph, [row], [first, second], coordinate)).toBe(
      false,
    );
    expect(
      projectMixedVariation(graph, [row], first, 100, coordinate),
    ).toBeNull();
  }
  expect(
    projectMixedVariation(graph, [row], [ratio(1n), zero, zero], 100),
  ).toBeNull();
});
