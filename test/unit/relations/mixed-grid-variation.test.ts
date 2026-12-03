import { expect, it } from "vitest";
import { checkMixedGridVariation } from "../../../src/layout/relations/check-mixed-grid.js";
import { nearbyMixedGrid } from "../../../src/layout/relations/mixed-grid.js";
import { ratio } from "../../../src/layout/relations/rational.js";

const graph = { variables: ["a", "b"], edges: [{ from: 0, to: 1, weight: 0 }] };
const rows = [
  {
    kind: "linear" as const,
    terms: [
      { variable: "a", coefficient: 1 },
      { variable: "b", coefficient: -2 },
    ],
    constant: 0,
  },
];

it("checks distinct integer pairs against every original bound and equality", () => {
  const zero = [ratio(0n), ratio(0n)];
  const other = [ratio(2n), ratio(1n)];
  expect(checkMixedGridVariation(graph, rows, [zero, other])).toBe(true);
  for (const proof of [
    [zero, zero],
    [zero, [{ numerator: 0n, denominator: 2n }, ratio(0n)]],
    [zero, [ratio(1n), ratio(1n, 2n)]],
    [zero, [ratio(-2n), ratio(-1n)]],
    [zero, [ratio(2n), ratio(0n)]],
    [zero, Array(2)],
    [zero],
    null!,
  ])
    expect(checkMixedGridVariation(graph, rows, proof)).toBe(false);
});

it("agrees with exhaustive integer-pair enumeration on small coupled systems", () => {
  // Removing exclusion handling or accepting a fractional/unchanged point fails.
  for (const a of [-2, -1, 1, 2]) {
    for (const b of [-2, -1, 1, 2]) {
      const input = [
        {
          kind: "linear" as const,
          terms: [
            { variable: "a", coefficient: a },
            { variable: "b", coefficient: b },
          ],
          constant: 0,
        },
      ];
      const point = [ratio(0n), ratio(0n)];
      let multiple = false;
      for (let x = 0; x <= 1; x++)
        for (let y = -1; y <= 1; y++)
          if ((x !== 0 || y !== 0) && a * x + b * y === 0) multiple = true;
      const next = nearbyMixedGrid(graph, input, point, 100, point);
      expect(next !== null).toBe(multiple);
      if (next)
        expect(checkMixedGridVariation(graph, input, [point, next])).toBe(true);
    }
  }
});
