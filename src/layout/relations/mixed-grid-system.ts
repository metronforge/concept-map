import type { RelationSystem } from "./types.js";
import type { LinearRelation } from "./linear.js";
import type { MixedResult } from "./mixed-result.js";
import type { MixedGraph } from "./mixed-rows.js";
import type { Rational } from "./rational.js";
import { mixedInput } from "./mixed-input.js";
import { classifyMixed } from "./mixed-classify.js";
import { nearbyMixedGrid } from "./mixed-grid.js";
import { checkMixedGridVariation } from "./check-mixed-grid.js";
import { checkMixedGridSystem } from "./check-mixed-grid-system.js";

function gridPair(
  graph: MixedGraph,
  rows: LinearRelation[],
  values: Rational[][],
  maxNodes: number,
): Rational[][] | null {
  if (checkMixedGridVariation(graph, rows, values)) return values;
  const first = nearbyMixedGrid(graph, rows, values[0], maxNodes);
  if (!first) return null;
  const second =
    nearbyMixedGrid(graph, rows, values[1], maxNodes, first) ??
    nearbyMixedGrid(graph, rows, first, maxNodes, first);
  return second ? [first, second] : null;
}

/** Sufficient checked grid statuses for source bounds plus tick equalities.
 * Preserve rational contradiction proofs and integral rational singletons;
 * otherwise seek two integer points with nearby searches. Failure remains
 * undecided, including fractional rational singletons and grid-only uniqueness.
 * maxRows is per rational projection; maxNodes is per nearby search (at most
 * three). Both are nonnegative safe integers. These caps do not bound input
 * processing, equality elimination, arithmetic bit size or wall time.
 * No rounding or general integer infeasibility proof.
 */
export function solveMixedGridSystem(
  system: RelationSystem,
  rows: LinearRelation[],
  maxRows: number,
  maxNodes: number,
): MixedResult | null {
  if (!Number.isSafeInteger(maxNodes) || maxNodes < 0)
    throw new RangeError(
      "Mixed grid node budget must be a nonnegative safe integer",
    );
  const input = mixedInput(system, rows);
  let result: MixedResult | null = classifyMixed(
    input.graph,
    input.rows,
    maxRows,
  );
  if (result?.status === "underdetermined") {
    const pair = gridPair(input.graph, input.rows, result.values, maxNodes);
    result = pair ? { status: "underdetermined", values: pair } : null;
  }
  return result && checkMixedGridSystem(system, rows, result) ? result : null;
}
