import type { RelationSystem } from "./types.js";
import type { LinearRelation } from "./linear.js";
import type { MixedResult } from "./mixed-result.js";
import { mixedInput } from "./mixed-input.js";
import { checkMixedResult } from "./check-mixed-result.js";
import { checkMixedGrid, checkMixedGridVariation } from "./check-mixed-grid.js";

/** Reconstruct source rows without solving. A rational contradiction excludes
 * grid solutions too. Uniqueness needs an integer point and rational fixedness
 * proofs for every coordinate; motion needs two distinct integer points.
 */
export function checkMixedGridSystem(
  system: RelationSystem,
  rows: LinearRelation[],
  result: MixedResult,
): boolean {
  try {
    const input = mixedInput(system, rows);
    if (!checkMixedResult(input.graph, input.rows, result)) return false;
    if (result.status === "contradictory") return true;
    return result.status === "determined"
      ? checkMixedGrid(input.graph, input.rows, result.point)
      : checkMixedGridVariation(input.graph, input.rows, result.values);
  } catch {
    return false;
  }
}
