import { expect, test } from "vitest";
import fc from "fast-check";
import {
  echelon,
  matrixRank,
} from "../../../src/layout/relations/check-linear.js";

// Independent oracle: rank modulo a 61-bit prime. For small integer matrices
// a wrong answer here would need the prime to divide a nonzero minor.
const P = 2305843009213693951n;
const mod = (v: bigint) => ((v % P) + P) % P;
function power(b: bigint, e: bigint): bigint {
  let r = 1n;
  for (b = mod(b); e > 0n; e >>= 1n, b = (b * b) % P)
    if (e & 1n) r = (r * b) % P;
  return r;
}
function rankModP(input: bigint[][], columns: number): number {
  const rows = input.map((row) => row.map(mod));
  let r = 0;
  for (let c = 0; c < columns; c++) {
    const k = rows.findIndex((row, i) => i >= r && row[c] !== 0n);
    if (k < 0) continue;
    [rows[r], rows[k]] = [rows[k], rows[r]];
    const inv = power(rows[r][c], P - 2n);
    for (let i = r + 1; i < rows.length; i++) {
      const f = (rows[i][c] * inv) % P;
      rows[i] = rows[i].map((v, j) => mod(v - f * rows[r][j]));
    }
    r++;
  }
  return r;
}

// #200: the matrices that made the old elimination reach 557 317-bit
// intermediates at n = 20 (LCG seed 12345, entries in -3..3, generated
// consecutively). Fraction-free elimination keeps entries as minors.
test("ranks the #200 matrices exactly without integer blow-up", () => {
  let seed = 12345;
  const next = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return BigInt(((seed >>> 16) % 7) - 3);
  };
  for (const n of [8, 12, 16, 20]) {
    const m = Array.from({ length: n }, () => Array.from({ length: n }, next));
    const { rank, rows } = echelon(m, n);
    expect(rank).toBe(rankModP(m, n));
    // Hadamard's bound for an n×n minor with entries in -3..3 is far below
    // 100 bits; the old elimination reached 557 317 bits at n = 20.
    const bits = Math.max(
      ...rows.flat().map((v) => (v < 0n ? -v : v).toString(2).length),
    );
    expect(bits).toBeLessThan(100);
  }
});

test("agrees with the modular rank on singular, rectangular and zero-pivot matrices", () => {
  const entry = fc.integer({ min: -9, max: 9 }).map(BigInt);
  fc.assert(
    fc.property(
      fc.integer({ min: 1, max: 7 }),
      fc.integer({ min: 1, max: 7 }),
      fc.array(fc.array(entry, { minLength: 7, maxLength: 7 }), {
        minLength: 7,
        maxLength: 7,
      }),
      fc.integer({ min: 0, max: 6 }),
      (rows, columns, cells, copy) => {
        const m = cells.slice(0, rows).map((row) => row.slice(0, columns));
        // Repeat a row and zero a column to force dependency and zero pivots.
        if (rows > 1) m[rows - 1] = [...m[copy % rows]];
        for (const row of m) row[copy % columns] = 0n;
        expect(matrixRank(m, columns)).toBe(rankModP(m, columns));
      },
    ),
    { numRuns: 300, seed: 200 },
  );
});
