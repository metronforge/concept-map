import type { LayoutProblem } from "../problem.js";
import { arrowObjective } from "./objective.js";
import type { ArrowTerm } from "./objective.js";
import { pinObjective } from "./pin-objective.js";
import type { RelationGraph } from "../math/types.js";

export interface SketchWeights {
  pin: number;
  arrow: number;
}

/** One L1 objective over both axes, using the existing centre rounding policy. */
export function jointSketchObjective(
  problem: Pick<LayoutProblem, "edges" | "constraints">,
  graph: RelationGraph,
  weights: SketchWeights,
): ArrowTerm[] {
  if (
    ![weights.pin, weights.arrow].every(
      (weight) => Number.isSafeInteger(weight) && weight >= 0,
    )
  )
    throw new RangeError("Sketch weights must be nonnegative exact integers");
  return ([0, 1] as const).flatMap((axis) => {
    const prefix = axis === 0 ? "x." : "y.";
    const qualified = {
      ...problem,
      edges: problem.edges.map((edge) => ({
        ...edge,
        from: `${prefix}${edge.from}`,
        to: `${prefix}${edge.to}`,
      })),
    };
    return [
      ...arrowObjective(qualified, graph).map((term) => ({
        ...term,
        weight: term.weight * weights.arrow,
      })),
      ...pinObjective(problem, graph, axis, prefix).map((term) => ({
        ...term,
        weight: weights.pin,
      })),
    ].map((term) => {
      if (!Number.isSafeInteger(term.weight))
        throw new RangeError("Sketch term weight exceeds exact integers");
      return term;
    });
  });
}
