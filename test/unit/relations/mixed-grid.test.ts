import { expect, it } from "vitest";
import { nearbyMixedGrid } from "../../../src/layout/relations/mixed-grid.js";
import { checkMixedGrid } from "../../../src/layout/relations/check-mixed-grid.js";
import { ratio } from "../../../src/layout/relations/rational.js";
import type { LinearRelation } from "../../../src/layout/relations/linear.js";

const graph = { variables: ["a", "b"], edges: [] };
const row = (
  a: number | bigint,
  b: number | bigint,
  constant = 0,
): LinearRelation => ({
  kind: "linear",
  terms: [
    { variable: "a", coefficient: a },
    { variable: "b", coefficient: b },
  ],
  constant,
});

it("moves integral coordinates too, respecting signs, bounds and exact equalities", () => {
  for (const sign of [1n, -1n]) {
    const input = {
      ...graph,
      edges: [{ from: 0, to: 1, weight: Number(sign) }],
    };
    const rows = [row(1, -2)];
    const point = nearbyMixedGrid(
      input,
      rows,
      [ratio(sign), ratio(sign, 2n)],
      100,
    );
    expect(point).toEqual(
      sign > 0n ? [ratio(2n), ratio(1n)] : [ratio(0n), ratio(0n)],
    );
    expect(checkMixedGrid(input, rows, point!)).toBe(true);
  }
});

it("charges every partial assignment including rejected branches", () => {
  // root, a=1, four rejected b values, a=0, b=0: eight visits.
  const point = [ratio(1n), ratio(1n, 2n)];
  expect(nearbyMixedGrid(graph, [row(1, -2)], point, 7)).toBeNull();
  expect(nearbyMixedGrid(graph, [row(1, -2)], point, 8)).toEqual([
    ratio(0n),
    ratio(0n),
  ]);
  expect(nearbyMixedGrid(graph, [], [ratio(1n), ratio(2n)], 0)).toEqual([
    ratio(1n),
    ratio(2n),
  ]);
  for (const cap of [-1, 0.5, Infinity, NaN])
    expect(() => nearbyMixedGrid(graph, [], point, cap)).toThrow(RangeError);
});

it("keeps unsuccessful local searches undecided even when a distant integer exists", () => {
  expect(
    nearbyMixedGrid(graph, [row(0, 2, 1)], [ratio(0n), ratio(1n, 2n)], 100),
  ).toBeNull();
  expect(
    nearbyMixedGrid(graph, [row(1, -10)], [ratio(5n), ratio(1n, 2n)], 100),
  ).toBeNull();
  expect(checkMixedGrid(graph, [row(1, -10)], [ratio(0n), ratio(0n)])).toBe(
    true,
  );
});

it("checks original input feasibility and integrality independently", () => {
  expect(checkMixedGrid(graph, [], [ratio(0n), ratio(1n, 2n)])).toBe(false);
  expect(checkMixedGrid(graph, [row(1, -2)], [ratio(1n), ratio(1n)])).toBe(
    false,
  );
  expect(
    checkMixedGrid(graph, [], [{ numerator: 2n, denominator: 2n }, ratio(0n)]),
  ).toBe(true);
  for (const values of [
    null!,
    [],
    Array(2),
    [ratio(0n), { numerator: 1n, denominator: 0n }],
  ])
    expect(checkMixedGrid(graph, [], values)).toBe(false);
  expect(
    nearbyMixedGrid(graph, [row(1, -2)], [ratio(1n), ratio(1n)], 100),
  ).toBeNull();
  expect(
    checkMixedGrid(
      { ...graph, variables: ["a", "a"] },
      [],
      [ratio(0n), ratio(0n)],
    ),
  ).toBe(false);
});

it("retains empty systems and big integer tick values without numeric rounding", () => {
  expect(nearbyMixedGrid({ variables: [], edges: [] }, [], [], 0)).toEqual([]);
  const huge = 18014398509481985n;
  const point = nearbyMixedGrid(
    graph,
    [row(1n, -2n)],
    [ratio(huge), ratio(huge, 2n)],
    100,
  );
  expect(point).toEqual([ratio(huge - 1n), ratio((huge - 1n) / 2n)]);
  expect(checkMixedGrid(graph, [row(1n, -2n)], point!)).toBe(true);
});

it("agrees with exhaustive local enumeration on coupled rows and repeated terms", () => {
  // Independent oracle: enumerate all integer pairs in the specified neighborhood.
  for (const a of [-3, -1, 1, 3]) {
    for (const b of [-3, -1, 1, 3]) {
      for (const x of [-2, -1, 1, 2]) {
        for (const y of [-2, -1, 1, 2]) {
          const constant = (a * x + b * y) / 2;
          if (!Number.isInteger(constant)) continue;
          const rows = [row(a, b, constant)];
          // Split a coefficient to check conservative pruning of repeated terms.
          rows[0].terms = [
            { variable: "a", coefficient: a - 1 },
            { variable: "a", coefficient: 1 },
            { variable: "b", coefficient: b },
          ];
          const input = {
            ...graph,
            edges: [{ from: 1, to: 2, weight: Math.floor((y - x) / 2) }],
          };
          let feasible = false;
          for (let i = Math.floor(x / 2) - 1; i <= Math.ceil(x / 2) + 1; i++)
            for (let j = Math.floor(y / 2) - 1; j <= Math.ceil(y / 2) + 1; j++)
              if (
                a * i + b * j === constant &&
                j - i >= Math.floor((y - x) / 2)
              )
                feasible = true;
          const result = nearbyMixedGrid(
            input,
            rows,
            [ratio(BigInt(x), 2n), ratio(BigInt(y), 2n)],
            100,
          );
          expect(result !== null).toBe(feasible);
          if (result) expect(checkMixedGrid(input, rows, result)).toBe(true);
        }
      }
    }
  }
});

it("excludes equal grid values and charges the rejected complete assignment", () => {
  const input = { variables: ["a"], edges: [] };
  const point = [ratio(0n)];
  const excluded = [{ numerator: 0n, denominator: 2n }];
  // Root, excluded a=0, accepted a=-1: three visits.
  expect(nearbyMixedGrid(input, [], point, 2, excluded)).toBeNull();
  expect(nearbyMixedGrid(input, [], point, 3, excluded)).toEqual([ratio(-1n)]);
  expect(nearbyMixedGrid(input, [], [ratio(1n)], 0, excluded)).toEqual([
    ratio(1n),
  ]);
});

it("keeps absent second grid solutions undecided and validates the exclusion", () => {
  const point = [ratio(0n), ratio(0n)];
  const pinned = [row(1, 0), row(0, 1)];
  expect(nearbyMixedGrid(graph, pinned, point, 100, point)).toBeNull();
  // Rational motion exists on a=2b, but this neighborhood has only (0,0).
  expect(nearbyMixedGrid(graph, [row(1, -2)], point, 100, point)).toBeNull();
  for (const excluded of [[], Array(2), [ratio(0n), ratio(1n, 2n)]])
    expect(nearbyMixedGrid(graph, [], point, 100, excluded)).toBeNull();
  expect(
    nearbyMixedGrid(graph, pinned, point, 100, [ratio(1n), ratio(0n)]),
  ).toBeNull();
  expect(
    nearbyMixedGrid({ variables: [], edges: [] }, [], [], 10, []),
  ).toBeNull();
});
