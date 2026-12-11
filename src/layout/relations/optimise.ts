import type { BindSketch } from "./sketch-program.js";
import {
  checkObjectiveCertificate,
  type ObjectiveCertificate,
} from "../math/check-objective.js";
import type { ArrowTerm } from "./objective.js";
import { arrowObjective } from "./objective.js";
import { normalizeRelations } from "../math/normalize.js";
import { exactTicks, units } from "../math/space.js";
import { minimumCostFlow } from "../math/min-cost-flow.js";
import { reduceArrowObjective } from "../math/reduce-objective.js";
import type { LayoutProblem } from "../problem.js";
import type { LayoutResult } from "../types.js";
import type { RelationSolution } from "../math/result.js";
import type { RelationSystem } from "../math/types.js";
import type { RelationGraph } from "../math/types.js";

/** A feasible zero-cost arrow is globally optimal with the zero dual flow. */
export function optimiseSingleArrow(
  graph: RelationGraph,
  term: ArrowTerm,
  positions: number[],
): { positions: number[]; certificate: ObjectiveCertificate } | null {
  return optimiseArrows(graph, [term], positions);
}

/** Find and independently certify a minimum-cost placement on the grid. */
export function optimiseArrows(
  graph: RelationGraph,
  terms: ArrowTerm[],
  positions: number[],
): { positions: number[]; certificate: ObjectiveCertificate } | null {
  const reduced = reduceArrowObjective(graph, terms);
  const optimum = minimumCostFlow(reduced);
  const next = optimum.positions.slice(0, graph.variables.length + 1);
  const certificate = {
    slopes: terms.map(
      (term, i) => optimum.flow[graph.edges.length + 2 * i] - term.weight,
    ),
    flows: optimum.flow.slice(0, graph.edges.length),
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
              j === axis ? units(after[i + 1]) : value,
            ) as (typeof nodes)[string],
          ] as const,
        ],
  );
  return changed.length ? { ...nodes, ...Object.fromEntries(changed) } : nodes;
}

/** A cross-axis graph point can be a useful proposal even if its untouched
 * coordinates have no original-grid membership. Do not open a grid objective
 * request for that geometry; it still goes through normal routing and checks. */
function exactOtherAxis(nodes: LayoutResult["nodes"], axis: 0 | 1): boolean {
  const other = axis === 0 ? 1 : 0;
  return Object.values(nodes).every(
    (box) => exactTicks(box[other]) !== undefined,
  );
}

/** Apply a certified zero-cost improvement after the checked placement. */
export function optimiseAligned(
  problem: LayoutProblem,
  system: RelationSystem,
  solution: RelationSolution,
  nodes: LayoutResult["nodes"],
  axis: 0 | 1,
  bind?: BindSketch,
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
  const verify =
    bind && exactOtherAxis(nodes, axis)
      ? bind({ system, graph, terms, axis })
      : undefined;
  const improved = optimiseArrows(graph, terms, positions);
  if (!improved) return nodes;
  const next = placedNodes(graph, nodes, positions, improved.positions, axis);
  return verify && !verify(next, improved.certificate) ? nodes : next;
}
