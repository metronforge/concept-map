/**
 * Flow mode of the placement state. When every row is a difference bound
 * x_to - x_from >= w (an equality is two of them), the point nearest the
 * targets in weighted L1 is the dual of a minimum-cost flow. Its matrix is
 * totally unimodular, so the optimum is whole ticks without rounding. The
 * point is checked against every bound before it is returned.
 */
import { longestPaths } from "./paths.js";
import { minimumCostFlow } from "./min-cost-flow.js";
import { reduceArrowObjective } from "./reduce-objective.js";
import { ratio, type Rational } from "./rational.js";
import type { Target } from "./placement-state.js";
import type { ArrowTerm } from "./arrow-terms.js";
import type { RelationGraph } from "./types.js";

function satisfied(graph: RelationGraph, at: readonly number[]): boolean {
  return (
    at[0] === 0 &&
    graph.edges.every(({ from, to, weight }) => at[to]! - at[from]! >= weight)
  );
}

function terms(graph: RelationGraph, targets: readonly Target[]): ArrowTerm[] {
  return targets.flatMap(({ coordinate, target, weight }) => {
    const vertex = graph.variables.indexOf(coordinate) + 1;
    if (!vertex) return [];
    // |x_v - x_origin - target|, with the origin at vertex 0.
    return [
      { from: vertex, to: 0, offset: -Number(target), weight: Number(weight) },
    ];
  });
}

/** Whole-tick point nearest the targets, in the order of the graph's
 * variables, or null when the bounds contradict each other or the flow
 * cannot certify a point (the caller then takes the general path). */
export function placeByFlow(
  graph: RelationGraph,
  targets: readonly Target[],
): Rational[] | null {
  const count = graph.variables.length + 1;
  if (longestPaths(graph, Array<number>(count).fill(0)).changed !== undefined)
    return null;
  let at: number[];
  try {
    at = minimumCostFlow(
      reduceArrowObjective(graph, terms(graph, targets)),
    ).positions.slice(0, count);
  } catch {
    return null;
  }
  if (!at.every(Number.isSafeInteger) || !satisfied(graph, at)) return null;
  return at.slice(1).map((value) => ratio(BigInt(value)));
}
