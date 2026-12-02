import type { RelationSystem } from "./types.js";
import type { LinearRelation } from "./linear.js";
import type { MixedGridResult } from "./mixed-grid-result.js";
import { mixedInput } from "./mixed-input.js";
import { checkMixedResult } from "./check-mixed-result.js";
import { checkMixedGrid, checkMixedGridVariation } from "./check-mixed-grid.js";
import {
  checkMixedGridDivisibility,
  checkMixedGridCombination,
} from "./check-mixed-grid-divisibility.js";

/** Reconstruct source rows without solving. A rational contradiction excludes
 * grid solutions too. Uniqueness needs an integer point and rational fixedness
 * proofs for every coordinate; motion needs two distinct integer points.
 * A checked rational singleton with any fractional coordinate excludes every
 * integer point. An indivisible integer combination of source equalities also
 * excludes grid points.
 * These certificates do not claim rational infeasibility.
 */
export function checkMixedGridSystem(
  system: RelationSystem,
  rows: LinearRelation[],
  result: MixedGridResult,
): boolean {
  try {
    const input = mixedInput(system, rows);
    if (result.status === "contradictory" && "indivisibleCombination" in result)
      return checkMixedGridCombination(
        input.graph,
        input.rows,
        result.indivisibleCombination,
      );
    if (result.status === "contradictory" && "indivisibleEquality" in result)
      return checkMixedGridDivisibility(
        input.graph,
        input.rows,
        result.indivisibleEquality,
      );
    if (result.status === "contradictory" && "singleton" in result) {
      const proof = result.singleton;
      return (
        proof.status === "determined" &&
        checkMixedResult(input.graph, input.rows, proof) &&
        proof.point.some((v) => v.numerator % v.denominator !== 0n)
      );
    }
    if (!checkMixedResult(input.graph, input.rows, result)) return false;
    if (result.status === "contradictory") return true;
    return result.status === "determined"
      ? checkMixedGrid(input.graph, input.rows, result.point)
      : checkMixedGridVariation(input.graph, input.rows, result.values);
  } catch {
    return false;
  }
}
