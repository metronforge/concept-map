/**
 * Flow mode of the placement state. When every row is a difference bound
 * x_to - x_from >= w (an equality is two of them), the point nearest the
 * targets in weighted L1 is the dual of a minimum-cost flow. Its matrix is
 * totally unimodular, so the optimum is whole ticks without rounding. Every
 * point comes with a dual certificate, checked before it is returned.
 */
import { longestPaths } from "./paths.js";
import { minimumCostFlow } from "./min-cost-flow.js";
import { reduceArrowObjective } from "./reduce-objective.js";
import {
  checkObjectiveCertificate,
  type ObjectiveCertificate,
} from "./check-objective.js";
import { ratio, type Rational } from "./rational.js";
import type { Target } from "./placement-state.js";
import type { ArrowTerm } from "./arrow-terms.js";
import type { RelationGraph } from "./types.js";

/** The minimum of a weighted L1 objective over difference bounds, in whole
 * ticks, with an independently checked dual certificate; null when the
 * certificate does not check. Positions start with the origin, vertex 0.
 * The sketch and the placement state both use this one flow. */
export function optimiseFlow(
  graph: RelationGraph,
  terms: ArrowTerm[],
): { positions: number[]; certificate: ObjectiveCertificate } | null {
  const optimum = minimumCostFlow(reduceArrowObjective(graph, terms));
  const positions = optimum.positions.slice(0, graph.variables.length + 1);
  const certificate = {
    slopes: terms.map(
      (term, i) => optimum.flow[graph.edges.length + 2 * i]! - term.weight,
    ),
    flows: optimum.flow.slice(0, graph.edges.length),
  };
  return checkObjectiveCertificate(graph, terms, positions, certificate)
    ? { positions, certificate }
    : null;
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
  try {
    const optimum = optimiseFlow(graph, terms(graph, targets));
    return optimum
      ? optimum.positions.slice(1).map((value) => ratio(BigInt(value)))
      : null;
  } catch {
    return null;
  }
}
