import { expect, it } from "vitest";
import { integerLattice } from "../../../src/layout/relations/integer-lattice.js";
import { checkGridContradiction } from "../../../src/layout/relations/check-grid-contradiction.js";
import { ratio } from "../../../src/layout/relations/rational.js";
import type { LinearRelation } from "../../../src/layout/relations/linear.js";

const variables = ["a", "b", "c"];
const row = (
  cells: (number | bigint)[],
  constant: number | bigint = 0,
): LinearRelation => ({
  kind: "linear",
  terms: cells.map((coefficient, i) => ({
    variable: variables[i],
    coefficient,
  })),
  constant,
});

it("preserves the full integer spacing of between stencils up to denominator 64", () => {
  // Missing partition recorded in solver-state/insertion-and-grid.md: n > 6.
  for (let n = 2; n <= 64; n++) {
    for (let k = 1; k < n; k++) {
      const result = integerLattice(variables, [row([n - k, -n, k])]);
      expect(result.status).toBe("feasible");
      if (result.status !== "feasible") continue;
      expect(result.basis).toHaveLength(2);
      for (const v of [result.point, ...result.basis])
        expect(BigInt(n - k) * v[0] - BigInt(n) * v[1] + BigInt(k) * v[2]).toBe(
          0n,
        );
      // A rank-two sublattice of Z^3 is saturated iff its minors have gcd 1.
      const [u, v] = result.basis;
      const minors = [
        u[0] * v[1] - u[1] * v[0],
        u[0] * v[2] - u[2] * v[0],
        u[1] * v[2] - u[2] * v[1],
      ];
      const gcd = (a: bigint, b: bigint): bigint =>
        b === 0n ? (a < 0n ? -a : a) : gcd(b, a % b);
      expect(minors.reduce(gcd, 0n)).toBe(1n);
    }
  }
});

it("solves equal spacing with coupled rows, repeated terms and redundant rows", () => {
  const repeated = row([1, 0, 0], 3);
  repeated.terms.push({ variable: "a", coefficient: 1 });
  const rows = [
    row([1, -2, 1]),
    row([1, 1, 0], 3),
    row([-2, 4, -2]),
    row([0, 0, 0]),
  ];
  const result = integerLattice(variables, rows);
  expect(result.status).toBe("feasible");
  if (result.status !== "feasible") return;
  const [a, b, c] = result.point;
  expect(a + b).toBe(3n);
  expect(a + c).toBe(2n * b);
  expect(result.basis).toHaveLength(1);
  const [u, v, w] = result.basis[0];
  expect(u + v).toBe(0n);
  expect(u + w).toBe(2n * v);
  expect(u < 0n ? -u : u).toBe(1n);
  const impossible = integerLattice(variables, [repeated]);
  expect(impossible.status).toBe("gridContradictory");
});

it("certifies single-row, coupled and rational contradictions on the source rows", () => {
  for (const rows of [
    [row([2], 1)],
    [row([1, 1], 0), row([1, -1], 1)],
    [row([0], 3)],
    [row([1], 2), row([1], 3)],
  ]) {
    const result = integerLattice(variables, rows);
    expect(result.status).toBe("gridContradictory");
    if (result.status === "gridContradictory")
      expect(checkGridContradiction(variables, rows, result.proof)).toBe(true);
  }
});

it("checks certificate integrality and rejects malformed or unrelated proofs", () => {
  const rows = [row([2], 1)];
  expect(checkGridContradiction(variables, rows, [ratio(1n, 2n)])).toBe(true);
  for (const proof of [
    [],
    [ratio(1n)],
    [ratio(1n, 3n)],
    [ratio(0n)],
    Array(1),
    null!,
    [{ numerator: 1n, denominator: 0n }],
  ])
    expect(checkGridContradiction(variables, rows, proof)).toBe(false);
  expect(
    checkGridContradiction(variables, [row([2], 2)], [ratio(1n, 2n)]),
  ).toBe(false);
  expect(checkGridContradiction(["a", "a"], rows, [ratio(1n, 2n)])).toBe(false);
  expect(checkGridContradiction([], rows, [ratio(1n, 2n)])).toBe(false);
  expect(
    checkGridContradiction(variables, [row([0.5], 1)], [ratio(1n, 2n)]),
  ).toBe(false);
});

it("retains empty, unconstrained and huge integer systems and validates input", () => {
  expect(integerLattice([], [])).toEqual({
    status: "feasible",
    point: [],
    basis: [],
  });
  expect(integerLattice(["a", "b"], [])).toEqual({
    status: "feasible",
    point: [0n, 0n],
    basis: [
      [1n, 0n],
      [0n, 1n],
    ],
  });
  const huge = 18014398509481985n;
  expect(integerLattice(["a"], [row([-3n], -3n * huge)])).toEqual({
    status: "feasible",
    point: [huge],
    basis: [],
  });
  expect(() => integerLattice(["a", "a"], [])).toThrow();
  expect(() => integerLattice([], [row([1])])).toThrow();
  expect(() => integerLattice(variables, [row([0.5])])).toThrow();
});
