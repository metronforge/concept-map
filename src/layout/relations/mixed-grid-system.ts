import type { RelationSystem } from "./types.js";
import type { LinearRelation } from "./linear.js";
import type { MixedGridResult } from "./mixed-grid-result.js";
import type { MixedGraph } from "./mixed-rows.js";
import type { Rational } from "./rational.js";
import { mixedInput } from "./mixed-input.js";
import { classifyMixed } from "./mixed-classify.js";
import { nearbyMixedGrid } from "./mixed-grid.js";
import { mixedGridLine } from "./mixed-grid-line.js";
import { checkMixedGridVariation } from "./check-mixed-grid.js";
import { checkMixedGridSystem } from "./check-mixed-grid-system.js";
import { mixedGridCombination } from "./mixed-grid-divisibility.js";
import { checkMixedGridDivisibility } from "./check-mixed-grid-divisibility.js";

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
    nearbyMixedGrid(graph, rows, first, maxNodes, first) ??
    mixedGridLine(graph, rows, first, values[0]) ??
    mixedGridLine(graph, rows, first, values[1]);
  return second ? [first, second] : null;
}

function gridMotion(
  graph: MixedGraph,
  rows: LinearRelation[],
  values: Rational[][],
  maxNodes: number,
): MixedGridResult | null {
  const pair = gridPair(graph, rows, values, maxNodes);
  if (pair) return { status: "underdetermined", values: pair };
  const indivisibleEquality = rows.findIndex((_, i) =>
    checkMixedGridDivisibility(graph, rows, i),
  );
  if (indivisibleEquality >= 0)
    return { status: "contradictory", indivisibleEquality };
  const indivisibleCombination = mixedGridCombination(graph, rows);
  return indivisibleCombination
    ? { status: "contradictory", indivisibleCombination }
    : null;
}

/** Sufficient checked grid statuses for source bounds plus tick equalities.
 * Preserve rational contradiction proofs and integral rational singletons;
 * otherwise seek two integer points, trying primitive seed-line steps after
 * nearby searches miss. A fractional rational singleton proves grid
 * infeasibility, as does an integer combination of input equalities whose
 * coefficient gcd cannot divide its constant. Reduced rows, pairwise input
 * elimination and elimination modulo 2, 3, 5 and 7 propose combinations
 * for checking.
 * Other failures of local search
 * remain undecided.
 * maxRows is per rational projection; maxNodes is per nearby search (at most
 * three); the seed-line fallback tries at most four extra checked candidates.
 * Both are nonnegative safe integers. These caps do not bound input
 * processing, equality elimination, arithmetic bit size or wall time.
 * No rounding, general integer infeasibility or grid-only uniqueness proof.
 */
export function solveMixedGridSystem(
  system: RelationSystem,
  rows: LinearRelation[],
  maxRows: number,
  maxNodes: number,
): MixedGridResult | null {
  if (!Number.isSafeInteger(maxNodes) || maxNodes < 0)
    throw new RangeError(
      "Mixed grid node budget must be a nonnegative safe integer",
    );
  const input = mixedInput(system, rows);
  let result: MixedGridResult | null = classifyMixed(
    input.graph,
    input.rows,
    maxRows,
  );
  if (result?.status === "underdetermined")
    result = gridMotion(input.graph, input.rows, result.values, maxNodes);
  const grid: MixedGridResult | null =
    result?.status === "determined" &&
    result.point.some((v) => v.numerator % v.denominator !== 0n)
      ? { status: "contradictory", singleton: result }
      : result;
  return grid && checkMixedGridSystem(system, rows, grid) ? grid : null;
}
