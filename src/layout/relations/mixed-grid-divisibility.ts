import { reducedLinearCombinations } from "./linear.js";
import type { LinearRelation } from "./linear.js";
import type { MixedGraph } from "./mixed-rows.js";
import { checkMixedGridCombination } from "./check-mixed-grid-divisibility.js";

/** Try reduced equality rows as integer divisibility contradiction proposals.
 * Clear transform denominators so the proof contains only integer source-row
 * weights. Every proposal is reconstructed by the independent checker.
 * Null is undecided: reduced rows do not decide all integer equality systems.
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
  return null;
}
