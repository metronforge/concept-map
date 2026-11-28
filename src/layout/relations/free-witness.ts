import type { RelationBound } from "./bounds.js";
import type { RelationSolution } from "./result.js";
import type { RelationGraph } from "./types.js";

/** A feasible one-tick move from an endpoint or an unbounded ray. */
export function freeWitness(
  graph: RelationGraph,
  bounds: RelationBound[],
): Extract<RelationSolution, { status: "underdetermined" }> {
  const bound = bounds.find((item) => !item.determined)!;
  const target = graph.variables.indexOf(bound.variable) + 1;
  const ray = bound.lowerRay ?? bound.upperRay;
  const placement = ray?.placement ?? bound.lowerAttainment!;
  const upward = bound.lowerRay === null;
  const moving = new Set<number>();
  if (ray) {
    for (const variable of ray.variables)
      moving.add(graph.variables.indexOf(variable) + 1);
  } else {
    moving.add(target);
    const queue = [target];
    for (let i = 0; i < queue.length; i++)
      for (const edge of graph.edges) {
        if (edge.from !== queue[i] || moving.has(edge.to)) continue;
        if (placement[edge.to] - placement[edge.from] !== edge.weight) continue;
        moving.add(edge.to);
        queue.push(edge.to);
      }
  }
  return {
    status: "underdetermined",
    placements: graph.variables.map((variable, i) => ({
      variable,
      position: placement[i + 1] / 64,
    })),
    shift: {
      variables: graph.variables.filter((_, i) => moving.has(i + 1)),
      delta: (upward ? 1 : -1) / 64,
    },
  };
}
