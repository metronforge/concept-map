import { expect, it } from "vitest";
import fc from "fast-check";
import { projectMixedFixed } from "../../../src/layout/relations/mixed-fixed.js";
import { checkMixedFixed } from "../../../src/layout/relations/check-mixed-fixed.js";
import { ratio } from "../../../src/layout/relations/rational.js";
import type { LinearRelation } from "../../../src/layout/relations/linear.js";
import { solveLinearEqualities } from "../../../src/layout/relations/linear.js";
import { classifyMixed } from "../../../src/layout/relations/mixed-classify.js";
import { checkMixedResult } from "../../../src/layout/relations/check-mixed-result.js";

const variables = ["a", "b", "c"];
const linear = (coefficients: number[], constant: number): LinearRelation => ({
  kind: "linear",
  terms: coefficients.map((coefficient, i) => ({
    variable: variables[i],
    coefficient,
  })),
  constant,
});

it("proves a coordinate fixed by equalities within a one-row budget", () => {
  const graph = { variables: ["a", "b"], edges: [] };
  const rows = [
    {
      kind: "linear" as const,
      terms: [
        { variable: "a", coefficient: 1 },
        { variable: "b", coefficient: 1 },
      ],
      constant: 4,
    },
    {
      kind: "linear" as const,
      terms: [
        { variable: "a", coefficient: 1 },
        { variable: "b", coefficient: -1 },
      ],
      constant: 2,
    },
  ];
  const point = [ratio(3n), ratio(1n)];
  for (const coordinate of [0, 1]) {
    const proof = projectMixedFixed(graph, rows, point, coordinate, 1);
    expect(proof).not.toBeNull();
    expect(checkMixedFixed(graph, rows, point, coordinate, proof!)).toBe(true);
  }
});

it("returns only checked proofs when the equalities fix a coordinate", () => {
  const coefficient = fc.integer({ min: -2, max: 2 });
  fc.assert(
    fc.property(
      fc.array(fc.integer({ min: -4, max: 4 }), {
        minLength: 3,
        maxLength: 3,
      }),
      fc.array(fc.array(coefficient, { minLength: 3, maxLength: 3 }), {
        maxLength: 3,
      }),
      fc.array(
        fc.record({
          from: fc.integer({ min: 0, max: 3 }),
          to: fc.integer({ min: 0, max: 3 }),
          slack: fc.integer({ min: 0, max: 2 }),
        }),
        { maxLength: 3 },
      ),
      (values, rowCoefficients, edgeSpecs) => {
        // Build the system around an integer point so it is feasible.
        const at = [0, ...values];
        const rows = rowCoefficients.map((cs) =>
          linear(
            cs,
            cs.reduce((s, k, i) => s + k * values[i], 0),
          ),
        );
        const edges = edgeSpecs
          .filter(({ from, to }) => from !== to)
          .map(({ from, to, slack }) => ({
            from,
            to,
            weight: at[to] - at[from] - slack,
          }));
        const graph = { variables, edges };
        const point = values.map((v) => ratio(BigInt(v)));
        const reference = solveLinearEqualities(variables, rows);
        for (let coordinate = 0; coordinate < 3; coordinate++) {
          const byRows =
            reference.status === "determined" ||
            (reference.status === "underdetermined" &&
              reference.basis.every((v) => v[coordinate].numerator === 0n));
          const proof = projectMixedFixed(graph, rows, point, coordinate, 4);
          if (byRows) expect(proof).not.toBeNull();
          if (proof)
            expect(checkMixedFixed(graph, rows, point, coordinate, proof)).toBe(
              true,
            );
        }
      },
    ),
    { numRuns: 400, seed: 199 },
  );
});

// #199: equalities of full rank decide every coordinate, but with one tight
// bound the search over all coordinates ran past 20 000 rows for x9.
it("classifies a system its equalities determine, with a tight bound", () => {
  const names = Array.from({ length: 11 }, (_, i) => `x${i}`);
  const row = (terms: [number, number][]): LinearRelation => ({
    kind: "linear",
    terms: terms.map(([coefficient, i]) => ({
      variable: names[i],
      coefficient,
    })),
    constant: 0,
  });
  const graph = {
    variables: names,
    edges: [{ from: 4, to: 7, weight: 0 }],
  };
  const rows = [
    row([
      [8, 9],
      [-2, 10],
      [-6, 4],
    ]),
    row([
      [8, 3],
      [-6, 5],
      [-2, 6],
    ]),
    row([
      [10, 1],
      [-6, 6],
      [-4, 3],
    ]),
    row([
      [6, 5],
      [-4, 0],
      [-2, 2],
    ]),
    row([
      [8, 10],
      [-2, 1],
      [-6, 0],
    ]),
    row([
      [10, 4],
      [-6, 7],
      [-4, 8],
    ]),
    row([
      [10, 0],
      [-6, 5],
      [-4, 4],
    ]),
    row([
      [8, 5],
      [-6, 8],
      [-2, 1],
    ]),
    row([
      [6, 10],
      [-4, 2],
      [-2, 6],
    ]),
    row([
      [6, 0],
      [-2, 9],
      [-4, 6],
    ]),
    row([[1, 7]]),
  ];
  const result = classifyMixed(graph, rows, 100);
  expect(result?.status).toBe("determined");
  expect(checkMixedResult(graph, rows, result!)).toBe(true);
});
