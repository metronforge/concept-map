import type { Rational } from "./rational.js";
import type { LinearRelation } from "./linear.js";
import type { MixedGraph } from "./mixed-rows.js";
import { checkMixedFeasible } from "./check-mixed-feasible.js";

/** Original-row substitution and integer ticks; no search state is trusted. */
export function checkMixedGrid(
  graph: MixedGraph,
  rows: LinearRelation[],
  point: Rational[],
): boolean {
  return (
    checkMixedFeasible(graph, rows, point) &&
    point.every((v) => v.numerator % v.denominator === 0n)
  );
}
