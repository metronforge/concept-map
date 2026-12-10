import type { Rational } from "../math/rational.js";
import type { LinearRelation } from "../math/linear.js";
import type { MixedGraph, MixedFarkasWitness } from "./mixed-rows.js";
import { projectMixedFeasible } from "./mixed-feasible.js";
import { projectMixedContradiction } from "./mixed-contradiction.js";
import { projectMixedVariation } from "./mixed-variation.js";
import { projectMixedFixed } from "./mixed-fixed.js";
import type { MixedResult } from "./mixed-result.js";
import { checkMixedResult } from "./check-mixed-result.js";

function determined(
  graph: MixedGraph,
  rows: LinearRelation[],
  point: Rational[],
  maxRows: number,
): MixedResult | null {
  const fixed: MixedFarkasWitness[][] = [];
  for (let coordinate = 0; coordinate < graph.variables.length; coordinate++) {
    const proof = projectMixedFixed(graph, rows, point, coordinate, maxRows);
    if (!proof) return null;
    fixed.push(proof);
  }
  return { status: "determined", point, fixed };
}

/** Classify normalized tick bounds and integer equalities over the rationals.
 * maxRows applies to each projection search separately (including each signed
 * cone), not the whole call. At most 2 + 4 * variable count searches are made.
 * Equality elimination, rational bit size and wall time remain unbounded.
 * Null means no checked conclusion, including exhaustion; it is not a status.
 * This does not classify integer-grid solutions or round coordinates.
 */
export function classifyMixed(
  graph: MixedGraph,
  rows: LinearRelation[],
  maxRows: number,
): MixedResult | null {
  const point = projectMixedFeasible(graph, rows, maxRows);
  let result: MixedResult | null;
  if (point === null) {
    const proof = projectMixedContradiction(graph, rows, maxRows);
    result = proof ? { status: "contradictory", proof } : null;
  } else {
    const second = projectMixedVariation(graph, rows, point, maxRows);
    result = second
      ? { status: "underdetermined", values: [point, second] }
      : determined(graph, rows, point, maxRows);
  }
  return result && checkMixedResult(graph, rows, result) ? result : null;
}
