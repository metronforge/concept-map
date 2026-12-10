import type { Rational } from "../math/rational.js";
import type { LinearRelation } from "../math/linear.js";
import type { MixedGraph } from "./mixed-rows.js";
import { checkMixedVariation } from "./check-mixed-variation.js";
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

/** Original-row feasibility, integer ticks and exact distinctness, without search. */
export function checkMixedGridVariation(
  graph: MixedGraph,
  rows: LinearRelation[],
  proof: Rational[][],
): boolean {
  return (
    checkMixedVariation(graph, rows, proof) &&
    proof.every((point) => checkMixedGrid(graph, rows, point))
  );
}
