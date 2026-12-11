import { differs, nearbyIntegers, searchGrid } from "./grid-neighbourhood.js";
import type { GridConstraint } from "./grid-neighbourhood.js";
import type { Rational } from "./rational.js";
import type { LinearRelation } from "./linear.js";
import type { MixedGraph } from "./mixed-rows.js";
import { checkMixedFeasible } from "./check-mixed-feasible.js";
import { checkMixedGrid } from "./check-mixed-grid.js";

function constraints(
  graph: MixedGraph,
  rows: LinearRelation[],
): GridConstraint[] {
  const index = new Map(graph.variables.map((v, i) => [v, i + 1]));
  return [
    ...graph.edges.map((e): GridConstraint => ({
      terms: [
        [e.to, 1n],
        [e.from, -1n],
      ],
      constant: BigInt(e.weight),
      equality: false,
    })),
    ...rows.map((r): GridConstraint => ({
      terms: r.terms.map((t) => [
        index.get(t.variable)!,
        BigInt(t.coefficient),
      ]),
      constant: BigInt(r.constant),
      equality: true,
    })),
  ];
}

/** Seek integer ticks in floor-1 through ceil+1 around a checked rational point.
 * maxNodes charges the root and every partial/complete assignment, including
 * pruned ones. An already integral, nonexcluded point needs no search nodes.
 * An optional checked grid point is excluded by exact value. Input checks,
 * arithmetic bit size and wall time are not bounded by this cap. Null means
 * undecided, including exhaustion or absence of a nearby integer solution.
 * This is not an integer infeasibility or uniqueness classifier.
 */
export function nearbyMixedGrid(
  graph: MixedGraph,
  rows: LinearRelation[],
  point: Rational[],
  maxNodes: number,
  excluded?: Rational[],
): Rational[] | null {
  if (!Number.isSafeInteger(maxNodes) || maxNodes < 0)
    throw new RangeError(
      "Mixed grid node budget must be a nonnegative safe integer",
    );
  if (!checkMixedFeasible(graph, rows, point)) return null;
  if (excluded !== undefined && !checkMixedGrid(graph, rows, excluded))
    return null;
  if (
    checkMixedGrid(graph, rows, point) &&
    differs([0n, ...point.map((v) => v.numerator / v.denominator)], excluded)
  )
    return point;
  const result = searchGrid(
    nearbyIntegers(point),
    constraints(graph, rows),
    { remaining: maxNodes },
    excluded,
  );
  return result && checkMixedGrid(graph, rows, result) ? result : null;
}
