import type { Rational } from "../math/rational.js";
import type { LinearRelation } from "../math/linear.js";
import type { MixedGraph } from "./mixed-rows.js";
import { checkMixedFeasible } from "./check-mixed-feasible.js";

/** Two distinct points checked on original inputs prove rational motion.
 * No nullspace, cone construction or projection code is trusted.
 */
export function checkMixedVariation(
  graph: MixedGraph,
  rows: LinearRelation[],
  proof: Rational[][],
  coordinate?: number,
): boolean {
  try {
    if (
      coordinate !== undefined &&
      (!Number.isInteger(coordinate) ||
        coordinate < 0 ||
        coordinate >= graph.variables.length)
    )
      return false;
    if (!Array.isArray(proof) || proof.length !== 2) return false;
    const [first, second] = proof;
    if (
      !checkMixedFeasible(graph, rows, first) ||
      !checkMixedFeasible(graph, rows, second)
    )
      return false;
    return first.some(
      (v, i) =>
        (coordinate === undefined || coordinate === i) &&
        v.numerator * second[i].denominator !==
          second[i].numerator * v.denominator,
    );
  } catch {
    return false;
  }
}
