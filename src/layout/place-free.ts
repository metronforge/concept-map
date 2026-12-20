import type { SourceMap } from "../schema.js";
import type { LayoutProblem, Constraint } from "./problem.js";
import type { Measurer, Placer } from "./ports.js";
import type { PlacementOutcome } from "./outcomes.js";
import type { LayoutGraph, LayoutResult } from "./types.js";
import { rejectedFree, statedFree } from "./free-rejection.js";
import { place } from "./place.js";
import { problemGraph } from "./build-problem.js";
import { freeEdges } from "./route/free-edges.js";
import { excludeRankEdges } from "./route/exclude-rank-edges.js";
import { routeBounds } from "./route/channel-layout.js";
import { routeFree } from "./route/channel-free.js";
import { inspectRoutes } from "./inspect-routes.js";
import { routeDrawings, type RouteRefinement } from "./route-drawings.js";

function withoutExcluded(
  problem: LayoutProblem,
  ids: ReadonlySet<string>,
  placement = false,
): LayoutProblem {
  return {
    ...problem,
    edges: excludeRankEdges(problemGraph(problem), ids).edges,
    constraints: problem.constraints.filter(
      (c) =>
        !statedFree(c) &&
        (!placement || c.kind !== "sameRank") &&
        !("edge" in c && ids.has(c.edge)) &&
        !(c.kind === "mainPath" && c.edges.some((id) => ids.has(id))),
    ),
  };
}

async function routedCandidate(
  problem: LayoutProblem,
  placer: Placer,
  free: LayoutGraph,
  ids: ReadonlySet<string>,
): Promise<LayoutResult | null> {
  const candidate = await place(withoutExcluded(problem, ids, true), placer);
  if (candidate.kind !== "placed") return null;
  return routeOmitted(free, candidate.result, problem.constraints);
}

function routeOmitted(
  free: LayoutGraph,
  result: LayoutResult,
  constraints: readonly Constraint[],
) {
  return routeFree(free, result, routeBounds(result.nodes), constraints);
}

/** Compare an excluded-edge placement to the complete engine drawing. */
export async function placeFree(
  source: SourceMap,
  problem: LayoutProblem,
  placer: Placer,
  measurer: Measurer,
  refinement?: RouteRefinement,
): Promise<PlacementOutcome> {
  return placeFreeCandidate(source, problem, placer, measurer, refinement);
}

function placeFreeBaseline(problem: LayoutProblem, placer: Placer) {
  return place(
    {
      ...problem,
      constraints: problem.constraints.filter(
        (c) => !statedFree(c) && c.kind !== "sameRank",
      ),
    },
    placer,
  );
}

async function placeFreeCandidate(
  source: SourceMap,
  problem: LayoutProblem,
  placer: Placer,
  measurer: Measurer,
  refinement?: RouteRefinement,
): Promise<PlacementOutcome> {
  const baseline = await placeFreeBaseline(problem, placer);
  if (baseline.kind !== "placed") return baseline;
  const graph = problemGraph(problem);
  const free = freeEdges(graph, problem.constraints);
  const ids = new Set(free.edges.map((edge) => edge.id));
  const routed = await routedCandidate(problem, placer, free, ids);
  const routes = routeDrawings(
    source,
    graph,
    baseline.result,
    measurer,
    refinement,
  );
  const inspect = inspectRoutes(routes, baseline.result, problem.constraints);
  const conflicts = routed ? inspect(routed) : [...ids];
  if (!routed || conflicts.length)
    return rejectedFree(baseline, problem, placer, conflicts);
  routes.winners.push(["free", routed]);
  return { ...baseline, result: routed, routes, dropped: [] };
}

export { restoreNarrowFree } from "./responsive-free.js";
