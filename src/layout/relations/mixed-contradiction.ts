import type { LinearRelation } from "../math/linear.js";
import { mixedRows } from "./mixed-rows.js";
import type { MixedGraph, MixedFarkasWitness } from "./mixed-rows.js";
import { compact, leastPairs, project } from "./mixed-projection.js";

/** Exact Farkas search on normalized tick bounds and integer equalities.
 * maxRows bounds the total input + projected rows, before compaction. Null
 * means no proof, including budget exhaustion; it never implies feasibility.
 * Rational bit size and input width are not bounded by this row budget.
 */
export function projectMixedContradiction(
  graph: MixedGraph,
  equalities: LinearRelation[],
  maxRows: number,
): MixedFarkasWitness | null {
  if (!Number.isSafeInteger(maxRows) || maxRows < 0)
    throw new RangeError(
      "Mixed projection row budget must be a nonnegative safe integer",
    );
  let remaining = maxRows - graph.edges.length - 2 * equalities.length;
  if (remaining < 0) return null;
  let pending = mixedRows(graph, equalities);
  for (let dimension = graph.variables.length; dimension >= 0; dimension--) {
    const { rows, conflict } = compact(pending);
    if (conflict)
      return {
        bounds: conflict.weights.slice(0, graph.edges.length),
        equalities: conflict.weights.slice(graph.edges.length),
      };
    if (dimension === 0 || rows.length === 0) return null;
    const next = project(rows, leastPairs(rows, dimension), remaining);
    if (!next) return null;
    remaining -= next.length;
    pending = next;
  }
  return null;
}
