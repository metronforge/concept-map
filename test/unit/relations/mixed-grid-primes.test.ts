import { expect, it } from "vitest";
import { mixedGridOddPrimes } from "../../../src/layout/relations/mixed-grid-primes.js";
import { checkMixedGridCombination } from "../../../src/layout/relations/check-mixed-grid-divisibility.js";
import { solveMixedGridSystem } from "../../../src/layout/relations/mixed-grid-system.js";
import { checkMixedGridSystem } from "../../../src/layout/relations/check-mixed-grid-system.js";
import { solveMixedSystem } from "../../../src/layout/relations/mixed-system.js";
import type { LinearRelation } from "../../../src/layout/relations/linear.js";

function cycle(prime: bigint, size: number, constant = 1n) {
  const variables = [
    ...Array.from({ length: size }, (_, i) => `x${i}`),
    ...Array.from({ length: size }, (_, i) => `u${i}`),
  ];
  const rows: LinearRelation[] = Array.from({ length: size }, (_, i) => ({
    kind: "linear",
    terms: [
      { variable: `x${i}`, coefficient: prime },
      { variable: `u${i}`, coefficient: 1n },
      { variable: `u${(i + 1) % size}`, coefficient: -1n },
    ],
    constant: i === size - 1 ? constant : 0n,
  }));
  const system = {
    variables: ["origin", ...variables].map((id) => ({ id, size: 0 })),
    anchors: [{ id: "pin", variable: "origin", position: 0 }],
    relations: [],
  };
  return { graph: { variables, edges: [] }, rows, system };
}

it("proves twelve odd-prime cycle conflicts without grid search", () => {
  // Individual rows and pairs have gcd one. Summing the entire cycle
  // cancels u and gives prime * sum(x) = 1.
  for (const prime of [3n, 5n, 7n])
    for (const size of [3, 5, 7, 9]) {
      const { rows, system } = cycle(prime, size);
      for (const ordered of [rows, [...rows].reverse()]) {
        expect(solveMixedSystem(system, ordered, 1000)?.status).toBe(
          "underdetermined",
        );
        const result = solveMixedGridSystem(system, ordered, 1000, 0);
        expect(result?.status).toBe("contradictory");
        expect(checkMixedGridSystem(system, ordered, result!)).toBe(true);
        const changed = ordered.map((row) => ({ ...row, constant: 0n }));
        expect(checkMixedGridSystem(system, changed, result!)).toBe(false);
      }
    }
});

it("agrees with signed divisibility and preserves explicit integer solutions", () => {
  for (const prime of [3n, 5n, 7n])
    for (let constant = -8n; constant <= 8n; constant++) {
      const { graph, rows } = cycle(prime, 5, constant);
      const proof = mixedGridOddPrimes(graph, rows);
      // Multiples have x_last = constant/prime, u = 0.
      expect(proof !== null).toBe(constant % prime !== 0n);
      if (proof)
        expect(checkMixedGridCombination(graph, rows, proof)).toBe(true);
    }
});

it("tracks nonunit pivot inverses and repeated signed large coefficients", () => {
  for (const prime of [3n, 5n, 7n]) {
    const { graph, rows } = cycle(prime, 5, prime * 2n ** 80n + 1n);
    for (let i = 0; i < rows.length; i++) {
      // Each shared coefficient becomes +/-2 or +/-1. A certificate needs
      // unequal source weights; treating them as an unweighted subset fails.
      const scale = i % 2 === 0 ? -2n : 1n;
      rows[i].terms[1].coefficient = scale + 2n ** 80n;
      rows[i].terms.push({
        variable: rows[i].terms[1].variable,
        coefficient: -(2n ** 80n),
      });
      rows[i].terms[2].coefficient = -scale;
    }
    for (const ordered of [rows, [...rows].reverse()]) {
      const proof = mixedGridOddPrimes(graph, ordered);
      expect(proof).not.toBeNull();
      expect(checkMixedGridCombination(graph, ordered, proof!)).toBe(true);
    }
  }
});

it("leaves other primes and higher-power conflicts undecided", () => {
  for (const [divisor, constant] of [
    [9n, 3n],
    [11n, 1n],
    [25n, 5n],
    [49n, 7n],
  ]) {
    const { graph, rows } = cycle(divisor, 3, constant);
    expect(mixedGridOddPrimes(graph, rows)).toBeNull();
    expect(checkMixedGridCombination(graph, rows, [1n, 1n, 1n])).toBe(true);
  }
});

it("handles zero rows and rejects undeclared variables", () => {
  const graph = { variables: ["x"], edges: [] };
  const row: LinearRelation = {
    kind: "linear",
    terms: [
      { variable: "x", coefficient: 1 },
      { variable: "x", coefficient: -1 },
    ],
    constant: 0,
  };
  expect(mixedGridOddPrimes(graph, [])).toBeNull();
  expect(mixedGridOddPrimes(graph, [row, row])).toBeNull();
  expect(() =>
    mixedGridOddPrimes({ variables: [], edges: [] }, [row]),
  ).toThrow();
});
