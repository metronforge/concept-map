import { expect, it } from "vitest";
import { projectMixedFixed } from "../../../src/layout/relations/mixed-fixed.js";
import { checkMixedFixed } from "../../../src/layout/relations/check-mixed-fixed.js";
import { ratio, zero } from "../../../src/layout/relations/rational.js";
import type { LinearRelation } from "../../../src/layout/relations/linear.js";

const graph = {
  variables: ["a", "b"],
  edges: [
    { from: 0, to: 1, weight: 0 },
    { from: 0, to: 2, weight: 0 },
  ],
};
const row: LinearRelation = {
  kind: "linear",
  terms: [
    { variable: "a", coefficient: 1 },
    { variable: "b", coefficient: 2 },
  ],
  constant: 0,
};

it("proves coordinates fixed jointly by inequalities and a general equality", () => {
  for (const edges of [graph.edges, [...graph.edges].reverse()]) {
    const input = { ...graph, edges };
    for (const coordinate of [0, 1]) {
      const proof = projectMixedFixed(
        input,
        [row],
        [zero, zero],
        coordinate,
        100,
      );
      expect(proof).not.toBeNull();
      expect(
        checkMixedFixed(input, [row], [zero, zero], coordinate, proof!),
      ).toBe(true);
    }
  }
});

it("does not infer fixedness from one blocked sign or from slack bounds", () => {
  for (const edges of [
    graph.edges,
    [{ from: 1, to: 0, weight: 0 }],
    [
      { from: 0, to: 1, weight: -1 },
      { from: 1, to: 0, weight: -1 },
    ],
  ]) {
    expect(
      projectMixedFixed({ ...graph, edges }, [], [zero, zero], 0, 100),
    ).toBeNull();
  }
  // Both basis lines are blocked but the coupled direction (2, -1) is free.
  expect(
    projectMixedFixed({ ...graph, edges: [] }, [row], [zero, zero], 0, 100),
  ).toBeNull();
});

it("checks fractional fixed points and leaves other coordinates free", () => {
  const rows = [
    { ...row, terms: [{ variable: "a", coefficient: 2 }], constant: 1 },
  ];
  const input = { ...graph, edges: [] };
  const point = [ratio(1n, 2n), zero];
  const proof = projectMixedFixed(input, rows, point, 0, 100)!;
  expect(proof).not.toBeNull();
  expect(checkMixedFixed(input, rows, point, 0, proof)).toBe(true);
  expect(projectMixedFixed(input, rows, point, 1, 100)).toBeNull();
  expect(checkMixedFixed(input, [], point, 0, proof)).toBe(false);
});

it("charges each signed search and leaves budget exhaustion undecided", () => {
  const input = {
    variables: ["a"],
    edges: [
      { from: 0, to: 1, weight: 0 },
      { from: 1, to: 0, weight: 0 },
    ],
  };
  // Three input rows; parallel compaction leaves one projected pair per sign.
  expect(projectMixedFixed(input, [], [zero], 0, 3)).toBeNull();
  const proof = projectMixedFixed(input, [], [zero], 0, 4)!;
  expect(proof).not.toBeNull();
  expect(checkMixedFixed(input, [], [zero], 0, proof)).toBe(true);
  for (const budget of [-1, 0.5, Infinity, NaN])
    expect(() => projectMixedFixed(input, [], [zero], 0, budget)).toThrow();
});

it("rejects tampered signs, coordinates, input rows and infeasible points", () => {
  const proof = projectMixedFixed(graph, [row], [zero, zero], 0, 100)!;
  expect(
    checkMixedFixed(graph, [row], [zero, zero], 0, [proof[0], proof[0]]),
  ).toBe(false);
  expect(checkMixedFixed(graph, [], [zero, zero], 0, proof)).toBe(false);
  expect(
    checkMixedFixed({ ...graph, edges: [] }, [row], [zero, zero], 0, proof),
  ).toBe(false);
  expect(checkMixedFixed(graph, [row], [ratio(1n), zero], 0, proof)).toBe(
    false,
  );
  for (const coordinate of [-1, 2, 0.5, NaN]) {
    expect(checkMixedFixed(graph, [row], [zero, zero], coordinate, proof)).toBe(
      false,
    );
    expect(
      projectMixedFixed(graph, [row], [zero, zero], coordinate, 100),
    ).toBeNull();
  }
  expect(projectMixedFixed(graph, [row], [ratio(1n), zero], 0, 100)).toBeNull();
  expect(checkMixedFixed(graph, [row], Array(2), 0, proof)).toBe(false);
  expect(
    projectMixedFixed({ variables: [], edges: [] }, [], [], 0, 100),
  ).toBeNull();
  expect(checkMixedFixed(graph, [row], [zero, zero], 0, [])).toBe(false);
});
