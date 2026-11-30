import type { SourceMap } from "../schema.js";
import type { LayoutProblem } from "./problem.js";
import type { Measurer, Placer } from "./ports.js";
import type { RouteRefinement } from "./inspect-routes.js";
import { place } from "./place.js";
import { problemGraph } from "./build-problem.js";
import { sketchConflicts } from "./sketch-conflicts.js";
import { routeSketch } from "./sketch-route.js";

/** Optional preferred-pin pass after an engine places the boxes. */
export async function placeSketch(
  source: SourceMap,
  problem: LayoutProblem,
  placer: Placer,
  measurer: Measurer,
  refinement?: RouteRefinement,
  sizingWidthEm?: number,
) {
  const outcome = await place(problem, placer);
  if (outcome.kind !== "placed") return outcome;
  const graph = problemGraph(problem);
  const diagnostics = sketchConflicts(problem);
  const result = routeSketch(
    source,
    problem,
    graph,
    outcome.result,
    measurer,
    refinement,
    sizingWidthEm,
    diagnostics.record,
  );
  return {
    ...outcome,
    sketch: { problem, original: outcome.result },
    dropped: diagnostics.hints,
    unsupported: outcome.unsupported.filter((hint) => hint.kind !== "pin"),
    result,
  };
}
