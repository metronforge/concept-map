import { expect, it } from "vitest";
import { mixedGridLine } from "../../../src/layout/relations/mixed-grid-line.js";
import { ratio } from "../../../src/layout/relations/rational.js";
import type { MixedGraph } from "../../../src/layout/relations/mixed-rows.js";

const graph: MixedGraph = { variables: ["a", "b"], edges: [] };
const point = [ratio(0n), ratio(0n)];

it("clears rational denominators and reduces a direction to its first grid step", () => {
  // Without common-factor reduction the candidate (14,10) misses these bounds.
  const bounded: MixedGraph = {
    ...graph,
    edges: [
      { from: 1, to: 0, weight: -7 },
      { from: 2, to: 0, weight: -5 },
    ],
  };
  expect(
    mixedGridLine(bounded, [], point, [ratio(14n, 3n), ratio(10n, 3n)]),
  ).toEqual([ratio(7n), ratio(5n)]);
});

it("tries the opposite sign when the primitive forward step leaves the bounds", () => {
  const bounded: MixedGraph = {
    ...graph,
    edges: [{ from: 2, to: 0, weight: -2 }],
  };
  expect(
    mixedGridLine(bounded, [], point, [ratio(1n, 2n), ratio(3n, 2n)]),
  ).toEqual([ratio(-1n), ratio(-3n)]);
});

it("rejects steps outside source bounds or equalities and keeps grid-only uniqueness undecided", () => {
  const bounded: MixedGraph = {
    ...graph,
    edges: [
      { from: 0, to: 1, weight: 0 },
      { from: 1, to: 0, weight: -1 },
      { from: 0, to: 2, weight: 0 },
      { from: 2, to: 0, weight: -1 },
    ],
  };
  expect(
    mixedGridLine(bounded, [], point, [ratio(1n), ratio(1n, 2n)]),
  ).toBeNull();
  const rows = [
    {
      kind: "linear" as const,
      terms: [{ variable: "a", coefficient: 1 }],
      constant: 0,
    },
  ];
  expect(mixedGridLine(graph, rows, point, [ratio(1n), ratio(0n)])).toBeNull();
});

it("rejects invalid seeds and fractional starts and ignores a zero direction", () => {
  expect(mixedGridLine(graph, [], point, point)).toBeNull();
  expect(
    mixedGridLine(graph, [], [ratio(1n, 2n), ratio(0n)], point),
  ).toBeNull();
  expect(mixedGridLine(graph, [], point, [ratio(1n)])).toBeNull();
});
