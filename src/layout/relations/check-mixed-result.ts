import type { LinearRelation } from "../math/linear.js";
import type { MixedGraph } from "./mixed-rows.js";
import type { MixedResult } from "./mixed-result.js";
import { checkMixedFeasible } from "./check-mixed-feasible.js";
import { checkMixedContradiction } from "./check-mixed-contradiction.js";
import { checkMixedVariation } from "./check-mixed-variation.js";
import { checkMixedFixed } from "./check-mixed-fixed.js";

/** Check original input rows only; no search or elimination is trusted.
 * A determined result needs a feasible point and both signed fixedness proofs
 * for every variable. In particular, failure to find motion proves nothing.
 */
export function checkMixedResult(
  graph: MixedGraph,
  rows: LinearRelation[],
  result: MixedResult,
): boolean {
  try {
    switch (result?.status) {
      case "contradictory":
        return checkMixedContradiction(graph, rows, result.proof);
      case "underdetermined":
        return checkMixedVariation(graph, rows, result.values);
      case "determined":
        return (
          checkMixedFeasible(graph, rows, result.point) &&
          Array.isArray(result.fixed) &&
          result.fixed.length === graph.variables.length &&
          graph.variables.every((_, i) =>
            checkMixedFixed(graph, rows, result.point, i, result.fixed[i]),
          )
        );
      default:
        return false;
    }
  } catch {
    return false;
  }
}
