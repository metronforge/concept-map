import { expect, it } from "vitest";
import { latticeMixedGrid } from "../../../src/layout/relations/lattice-grid.js";
import { checkMixedGrid } from "../../../src/layout/relations/check-mixed-grid.js";
import { ratio } from "../../../src/layout/relations/rational.js";
import type { LinearRelation } from "../../../src/layout/relations/linear.js";

const graph = { variables: ["x", "y"], edges: [] };
const row = (a: bigint, b: bigint, constant = 0n): LinearRelation => ({
  kind: "linear",
  terms: [
    { variable: "x", coefficient: a },
    { variable: "y", coefficient: b },
  ],
  constant,
});

// Missing partitions in solver-state/insertion-and-grid.md: sparse grid
// solutions, with signed rows, nonzero offsets and exact large coordinates.
it("rounds signed sparse lattices and checks bounds in original coordinates", () => {
  for (const sign of [1n, -1n]) {
    const input = { ...graph, edges: [{ from: 0, to: 1, weight: 5 }] };
    const rows = [row(1n, -10n * sign)];
    const point = latticeMixedGrid(
      input,
      rows,
      [ratio(5n), ratio(sign, 2n)],
      100,
    );
    expect(point).toEqual([ratio(10n), ratio(sign)]);
    expect(checkMixedGrid(input, rows, point!)).toBe(true);
  }
});

it("lifts a nonzero particular solution without losing bigint precision", () => {
  const offset = 18014398509481985n;
  const rows = [row(1n, -10n, offset)];
  const point = latticeMixedGrid(
    graph,
    rows,
    [ratio(offset + 5n), ratio(1n, 2n)],
    100,
  );
  expect(point).not.toBeNull();
  expect(checkMixedGrid(graph, rows, point!)).toBe(true);
  expect(point![0].numerator).toBeGreaterThan(BigInt(Number.MAX_SAFE_INTEGER));
});

it("keeps exhausted search and integer infeasibility undecided", () => {
  const input = { ...graph, edges: [{ from: 0, to: 1, weight: 5 }] };
  const rows = [row(1n, -10n)];
  const seed = [ratio(5n), ratio(1n, 2n)];
  // The floor/ceil search visits the root and the two candidate parameters.
  expect(latticeMixedGrid(input, rows, seed, 2)).toBeNull();
  expect(latticeMixedGrid(input, rows, seed, 3)).toEqual([
    ratio(10n),
    ratio(1n),
  ]);
  expect(
    latticeMixedGrid(graph, [row(0n, 2n, 1n)], [ratio(0n), ratio(1n, 2n)], 100),
  ).toBeNull();
  for (const cap of [-1, 0.5, Infinity, NaN])
    expect(() => latticeMixedGrid(input, rows, seed, cap)).toThrow(RangeError);
});

it("validates seeds and preserves checked grid points without search", () => {
  const rows = [row(1n, -10n)];
  expect(latticeMixedGrid(graph, rows, [ratio(1n), ratio(1n)], 100)).toBeNull();
  for (const seed of [
    [],
    Array(2),
    [ratio(0n), { numerator: 1n, denominator: 0n }],
  ])
    expect(latticeMixedGrid(graph, rows, seed, 100)).toBeNull();
  const point = [ratio(10n), { numerator: 2n, denominator: 2n }];
  expect(latticeMixedGrid(graph, rows, point, 0)).toBe(point);
  expect(latticeMixedGrid({ variables: [], edges: [] }, [], [], 0)).toEqual([]);
});

it("agrees with exhaustive integer witnesses for bounded sparse rows", () => {
  // Independent finite oracle: coefficients include negative values and an
  // affine offset; upper and lower bounds leave at most 81 possible points.
  for (const coefficient of [-9n, -3n, 3n, 9n]) {
    const rows = [row(1n, -coefficient, 1n)];
    const seed = [ratio(4n + coefficient, 4n), ratio(1n, 4n)];
    const input = {
      ...graph,
      edges: [1, 2].flatMap((to) => [
        { from: 0, to, weight: -4 },
        { from: to, to: 0, weight: -4 },
      ]),
    };
    const witnesses = [];
    for (let x = -4n; x <= 4n; x++)
      for (let y = -4n; y <= 4n; y++)
        if (x - coefficient * y === 1n) witnesses.push([ratio(x), ratio(y)]);
    const result = latticeMixedGrid(input, rows, seed, 100);
    expect(result !== null).toBe(witnesses.length > 0);
    expect(witnesses).toContainEqual(result);
  }
});

it("widens the parameter window when floor and ceil cannot satisfy bounds", () => {
  // x=2y and x=z. The seed has y=1/2,z=1: rounding only y cannot
  // satisfy x=z. The wider window can also move the integral z coordinate.
  const input = {
    variables: ["x", "y", "z"],
    edges: [
      { from: 1, to: 3, weight: 0 },
      { from: 3, to: 1, weight: 0 },
    ],
  };
  const rows = [row(1n, -2n)];
  const point = latticeMixedGrid(
    input,
    rows,
    [ratio(1n), ratio(1n, 2n), ratio(1n)],
    100,
  );
  expect(point).not.toBeNull();
  expect(checkMixedGrid(input, rows, point!)).toBe(true);
  expect(point![2].numerator).not.toBe(1n);
});
