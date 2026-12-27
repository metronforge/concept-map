import type { SourceMap } from "../schema.js";
import type { LayoutProblem } from "./problem.js";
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
import { attachmentGeometry } from "./route/channel-geometry.js";
import { inspectRoutes } from "./inspect-routes.js";
import type { CrossingRefusal } from "./same-rank-outcome.js";
import { routeDrawings, type RouteRefinement } from "./route-drawings.js";
import type { DrawingFacts } from "./route-facts.js";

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
  return routeFree(
    free,
    candidate.result,
    routeBounds(candidate.result.nodes),
    problem.constraints,
    problem.edges,
  );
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

/** Only the full placement ranked the omitted arrows. Its raw and refined
 * drawings share verdicts, while another incumbent has its own. */
export function freeRepairs(full: DrawingFacts, excluded: ReadonlySet<string>) {
  const ids = full.constraints.flatMap(({ id, verdict: c }) =>
    c.kind === "free" && c.strength === "required" && excluded.has(c.edge)
      ? [id]
      : [],
  );
  return (ref: DrawingFacts) =>
    ref.constraints === full.constraints ? ids : [];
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
  const free = {
    ...freeEdges(graph, problem.constraints),
    geometry: attachmentGeometry(source),
  };
  const ids = new Set(free.edges.map((edge) => edge.id));
  const routed = await routedCandidate(problem, placer, free, ids);
  const routes = routeDrawings(
    source,
    graph,
    baseline.result,
    measurer,
    refinement,
  );
  const engine = routes.draw(baseline.result).raw;
  const repairs = freeRepairs(engine, ids);
  const inspect = inspectRoutes(
    routes,
    baseline.result,
    problem.constraints,
    repairs,
    false,
    problem.reportHintDefects,
  );
  const refusal: CrossingRefusal = {};
  const conflicts = routed ? inspect(routed, refusal) : [...ids];
  if (!routed || conflicts?.length !== 0)
    return rejectedFree(baseline, problem, placer, conflicts ?? [], refusal);
  routes.winners.push(["free", routed, repairs(engine)]);
  return { ...baseline, result: routed, routes, dropped: [] };
}

export { restoreNarrowFree } from "./responsive-free.js";
