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
  return optimiseArrows(graph, [term], positions);
}

/** Align all arrow targets when a feasible zero-cost placement exists. */
export function optimiseArrows(
  graph: RelationGraph,
  terms: ArrowTerm[],
  positions: number[],
): { positions: number[]; certificate: ObjectiveCertificate } | null {
  const next = [...positions];
  for (const term of terms) next[term.to] = next[term.from] + term.offset;
  const certificate = {
    slopes: terms.map(() => 0),
    flows: graph.edges.map(() => 0),
  };
  return checkObjectiveCertificate(graph, terms, next, certificate)
    ? { positions: next, certificate }
    : null;
}

function placedNodes(
  graph: RelationGraph,
  nodes: LayoutResult["nodes"],
  before: number[],
  after: number[],
  axis: 0 | 1,
): LayoutResult["nodes"] {
  const changed = graph.variables.flatMap((id, i) =>
    after[i + 1] === before[i + 1]
      ? []
      : [
          [
            id,
            nodes[id].map((value, j) =>
              j === axis ? after[i + 1] / 64 : value,
            ) as (typeof nodes)[string],
          ] as const,
        ],
  );
  return changed.length ? { ...nodes, ...Object.fromEntries(changed) } : nodes;
}

/** Apply a certified zero-cost improvement after the checked placement. */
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
  if (terms.length === 0) return nodes;
  const positions = [
    0,
    ...graph.variables.map(
      (id) =>
        (nodes[id]?.[axis] ??
          solution.placements.find((p) => p.variable === id)!.position) * 64,
    ),
  ];
  const improved = optimiseArrows(graph, terms, positions);
  if (!improved) return nodes;
  return placedNodes(graph, nodes, positions, improved.positions, axis);
}
