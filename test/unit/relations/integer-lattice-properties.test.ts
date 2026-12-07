import { expect, it } from "vitest";
import fc from "fast-check";
import { integerLattice } from "../../../src/layout/relations/integer-lattice.js";
import { checkGridContradiction } from "../../../src/layout/relations/check-grid-contradiction.js";
import type { LinearRelation } from "../../../src/layout/relations/linear.js";

// Independent small-matrix oracle: cofactors and minors, no row reduction.
const determinant = (a: bigint[][]): bigint =>
  a.length === 0
    ? 1n
    : a[0].reduce(
        (sum, value, j) =>
          sum +
          (j % 2 ? -value : value) *
            determinant(a.slice(1).map((row) => row.filter((_, k) => k !== j))),
        0n,
      );
const subsets = (n: number, k: number): number[][] => {
  if (k === 0) return [[]];
  if (k > n) return [];
  return [
    ...subsets(n - 1, k),
    ...subsets(n - 1, k - 1).map((s) => [...s, n - 1]),
  ];
};
const minors = (a: bigint[][], width: number, k: number) =>
  subsets(a.length, k).flatMap((rows) =>
    subsets(width, k).map((cols) =>
      determinant(rows.map((i) => cols.map((j) => a[i][j]))),
    ),
  );
const gcd = (a: bigint, b: bigint): bigint =>
  b ? gcd(b, a % b) : a < 0n ? -a : a;
const dot = (a: bigint[], b: bigint[]) =>
  a.reduce((s, x, i) => s + x * b[i], 0n);
const rowsFor = (a: bigint[][], b: bigint[]): LinearRelation[] =>
  a.map((cells, i) => ({
    kind: "linear",
    constant: b[i],
    terms: cells.map((coefficient, j) => ({
      variable: String(j),
      coefficient,
    })),
  }));
const systems = fc.integer({ min: 0, max: 4 }).chain((width) =>
  fc
    .record({
      a: fc.array(
        fc.array(
          fc.oneof(
            fc.constant(0n),
            fc.integer({ min: -9, max: 9 }).map(BigInt),
          ),
          { minLength: width, maxLength: width },
        ),
        { maxLength: 4 },
      ),
      witness: fc.array(fc.integer({ min: -9, max: 9 }).map(BigInt), {
        minLength: width,
        maxLength: width,
      }),
    })
    .map((s) => ({
      ...s,
      variables: Array.from({ length: width }, (_, i) => String(i)),
    })),
);

it("returns a particular point and the entire integer kernel of generated signed systems", () => {
  // Covers the random sparse-row partition requested after #152.
  fc.assert(
    fc.property(systems, ({ a, witness, variables }) => {
      const b = a.map((r) => dot(r, witness));
      const result = integerLattice(variables, rowsFor(a, b));
      expect(result.status).toBe("feasible");
      if (result.status !== "feasible") return;
      expect(a.map((r) => dot(r, result.point))).toEqual(b);
      for (const u of result.basis)
        expect(a.map((r) => dot(r, u))).toEqual(a.map(() => 0n));
      let rank = 0;
      for (let k = 1; k <= Math.min(a.length, variables.length); k++)
        if (minors(a, variables.length, k).some((v) => v !== 0n)) rank = k;
      const dimension = variables.length - rank;
      expect(result.basis).toHaveLength(dimension);
      // Index one in its rational span proves this is the saturated kernel,
      // not just linearly independent integer vectors inside it.
      expect(
        minors(result.basis, variables.length, dimension).reduce(gcd, 0n),
      ).toBe(1n);
    }),
    { numRuns: 250, seed: 302 },
  );
});

it("checks every generated rejection with original rows and accepts every returned point", () => {
  fc.assert(
    fc.property(
      systems,
      fc.array(fc.integer({ min: -9, max: 9 }), { minLength: 4, maxLength: 4 }),
      ({ a, variables }, constants) => {
        const b = constants.slice(0, a.length).map(BigInt);
        const rows = rowsFor(a, b);
        const result = integerLattice(variables, rows);
        if (result.status === "gridContradictory") {
          expect(checkGridContradiction(variables, rows, result.proof)).toBe(
            true,
          );
        } else {
          expect(a.map((r) => dot(r, result.point))).toEqual(b);
        }
      },
    ),
    { numRuns: 250, seed: 275 },
  );
});
