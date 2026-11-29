import {
  checkObjectiveCertificate,
  type ObjectiveCertificate,
} from "./check-objective.js";
import type { ArrowTerm } from "./objective.js";
import { arrowObjective } from "./objective.js";
import { normalizeRelations } from "./normalize.js";
import type { LayoutProblem } from "../problem.js";
import type { LayoutResult } from "../types.js";
import type { RelationSolution } from "./result.js";
import type { RelationSystem } from "./types.js";
import type { RelationGraph } from "./types.js";

/** A feasible zero-cost arrow is globally optimal with the zero dual flow. */
export function optimiseSingleArrow(
  graph: RelationGraph,
  term: ArrowTerm,
  positions: number[],
): { positions: number[]; certificate: ObjectiveCertificate } | null {
  const next = [...positions];
  next[term.to] = positions[term.from] + term.offset;
  const certificate = { slopes: [0], flows: graph.edges.map(() => 0) };
  return checkObjectiveCertificate(graph, [term], next, certificate)
    ? { positions: next, certificate }
    : null;
}

/** Apply a certified one-arrow improvement after the checked placement. */
export function optimiseAligned(
  problem: LayoutProblem,
  system: RelationSystem,
  solution: RelationSolution,
  nodes: LayoutResult["nodes"],
  axis: 0 | 1,
): LayoutResult["nodes"] {
  if (solution.status !== "determined") return nodes;
  if (
    !problem.constraints.some(
      (constraint) =>
        constraint.kind === "pin" && constraint.strength === "required",
    )
  )
    return nodes;
  const graph = normalizeRelations(system);
  const terms = arrowObjective(problem, graph);
  if (terms.length !== 1) return nodes;
  const positions = [
    0,
    ...graph.variables.map(
      (id) =>
        (nodes[id]?.[axis] ??
          solution.placements.find((p) => p.variable === id)!.position) * 64,
    ),
  ];
  const improved = optimiseSingleArrow(graph, terms[0], positions);
  if (!improved) return nodes;
  const index = terms[0].to;
  if (improved.positions[index] === positions[index]) return nodes;
  const id = graph.variables[index - 1];
  return {
    ...nodes,
    [id]: nodes[id].map((value, i) =>
      i === axis ? improved.positions[index] / 64 : value,
    ) as (typeof nodes)[string],
  };
}
