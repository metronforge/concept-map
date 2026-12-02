import { expect, it } from "vitest";
import { mixedGridParity } from "../../../src/layout/relations/mixed-grid-parity.js";
import { checkMixedGridCombination } from "../../../src/layout/relations/check-mixed-grid-divisibility.js";
import type { LinearRelation } from "../../../src/layout/relations/linear.js";

function cycle(size: number, constant: bigint) {
  const graph = {
    variables: Array.from({ length: size }, (_, i) => [
      `x${i}`,
      `u${i}`,
    ]).flat(),
    edges: [],
  };
  const rows: LinearRelation[] = Array.from({ length: size }, (_, i) => ({
    kind: "linear",
    terms: [
      { variable: `x${i}`, coefficient: 2n },
      { variable: `u${i}`, coefficient: 1n },
      { variable: `u${(i + 1) % size}`, coefficient: 1n },
    ],
    constant: i === size - 1 ? constant : 0n,
  }));
  return { graph, rows };
}

it("proves parity conflicts requiring three to seventeen source rows", () => {
  // Any proper subset leaves an odd coefficient; only the complete cycle
  // has all coefficients even. Dropping source tracking loses these proofs.
  for (const size of [3, 5, 7, 9, 11, 13, 15, 17]) {
    const { graph, rows } = cycle(size, 1n);
    for (const ordered of [rows, [...rows].reverse()]) {
      const proof = mixedGridParity(graph, ordered);
      expect(proof).not.toBeNull();
      expect(checkMixedGridCombination(graph, ordered, proof!)).toBe(true);
      ordered[0] = {
        ...ordered[0],
        constant: ordered[0].constant === 0n ? 1n : 0n,
      };
      expect(checkMixedGridCombination(graph, ordered, proof!)).toBe(false);
    }
  }
});

it("does not confuse signed even constants with parity conflicts", () => {
  // An even last constant has the integer point x_last = constant/2, u = 0.
  for (const constant of [-4n, -3n, -2n, -1n, 0n, 1n, 2n, 3n]) {
    const { graph, rows } = cycle(5, constant);
    const proof = mixedGridParity(graph, rows);
    expect(proof !== null).toBe(constant % 2n !== 0n);
    if (proof) expect(checkMixedGridCombination(graph, rows, proof)).toBe(true);
  }
});

it("combines repeated terms with negative coefficients and large integers", () => {
  // Each u coefficient is -1 after summing, not the parity of its last term.
  const { graph, rows } = cycle(3, 2n ** 80n + 1n);
  for (const row of rows) {
    row.terms[0].coefficient = 2n ** 80n;
    row.terms.push({ variable: row.terms[1].variable, coefficient: -2n });
    row.terms.push({ variable: row.terms[2].variable, coefficient: -2n });
  }
  const proof = mixedGridParity(graph, rows);
  expect(proof).not.toBeNull();
  expect(checkMixedGridCombination(graph, rows, proof!)).toBe(true);
});

it("leaves an odd-prime divisibility conflict undecided", () => {
  // 3x = 1 excludes integers but is consistent modulo two.
  const graph = { variables: ["x"], edges: [] };
  const rows: LinearRelation[] = [
    { kind: "linear", terms: [{ variable: "x", coefficient: 3 }], constant: 1 },
  ];
  expect(mixedGridParity(graph, rows)).toBeNull();
  expect(checkMixedGridCombination(graph, rows, [1n])).toBe(true);
});

it("preserves zero rows and rejects undeclared variables", () => {
  const graph = { variables: ["x"], edges: [] };
  const row: LinearRelation = {
    kind: "linear",
    terms: [
      { variable: "x", coefficient: 1 },
      { variable: "x", coefficient: -1 },
    ],
    constant: 0,
  };
  expect(mixedGridParity(graph, [])).toBeNull();
  expect(mixedGridParity(graph, [row, row])).toBeNull();
  expect(() => mixedGridParity({ variables: [], edges: [] }, [row])).toThrow();
});
