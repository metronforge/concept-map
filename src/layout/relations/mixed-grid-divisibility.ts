import { reducedLinearCombinations } from "./linear.js";
import type { LinearRelation } from "./linear.js";
import type { MixedGraph } from "./mixed-rows.js";
import { checkMixedGridCombination } from "./check-mixed-grid-divisibility.js";
import { mixedGridOddPrimes } from "./mixed-grid-primes.js";
import { mixedGridParity } from "./mixed-grid-parity.js";
import { ratio } from "./rational.js";

function pairedCombination(
  graph: MixedGraph,
  rows: LinearRelation[],
): bigint[] | null {
  const coefficients = rows.map((row) => {
    const combined = new Map<string, bigint>();
    for (const { variable, coefficient } of row.terms)
      combined.set(
        variable,
        (combined.get(variable) ?? 0n) + BigInt(coefficient),
      );
    return combined;
  });
  for (let i = 0; i < rows.length; i++) {
    for (let j = i + 1; j < rows.length; j++) {
      for (const [variable, a] of coefficients[i]) {
        const b = coefficients[j].get(variable) ?? 0n;
        if (a === 0n || b === 0n) continue;
        const factor = ratio(b, a);
        const weights = rows.map(() => 0n);
        weights[i] = factor.numerator;
        weights[j] = -factor.denominator;
        if (checkMixedGridCombination(graph, rows, weights)) return weights;
      }
    }
  }
  return null;
}

/** Try reduced rows, input-row pairs, then elimination modulo 2, 3, 5 and 7.
 * Clear transform denominators so the proof contains only integer source-row
 * weights. Every proposal is reconstructed by the independent checker.
 * Pair proposals use coprime integer weights and the same independent checker.
 * At most rows² * variables pair proposals; no search cap bounds this pass.
 * Null is undecided: these proposals do not decide all integer equality systems.
 * Elimination, arithmetic bit size and wall time are not bounded by search caps.
 */
export function mixedGridCombination(
  graph: MixedGraph,
  rows: LinearRelation[],
): bigint[] | null {
  for (const origin of reducedLinearCombinations(graph.variables, rows)) {
    const denominator = origin.reduce((d, v) => d * v.denominator, 1n);
    const weights = origin.map(
      (v) => v.numerator * (denominator / v.denominator),
    );
    if (checkMixedGridCombination(graph, rows, weights)) return weights;
  }
  return (
    pairedCombination(graph, rows) ??
    mixedGridParity(graph, rows) ??
    mixedGridOddPrimes(graph, rows)
  );
}
