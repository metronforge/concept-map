import type { SourceMap } from "../schema.js";
import { ResultRejectedError } from "./errors.js";
import type { LayoutProblem } from "./problem.js";
import type { Measurer, Placer } from "./ports.js";
import type { RouteRefinement } from "./inspect-routes.js";
import type { PlacementOutcome } from "./outcomes.js";
import { place } from "./place.js";
import { problemGraph } from "./build-problem.js";
import { sketchConflicts } from "./sketch-conflicts.js";
import { chooseSketch } from "./sketch-route.js";
import { routeDrawings } from "./route-drawings.js";
import { checkConstraints } from "./stages/constraints.js";
import type { LayoutResult } from "./types.js";

function compatibleAttachments(problem: LayoutProblem, result: LayoutResult) {
  return problem.nodes.every(({ id, width, height }) => {
    const box = result.nodes[id];
    return box[2] === width && box[3] === height;
  });
}

function rejectSketchProposal(placer: string): never {
  throw new ResultRejectedError({
    placer,
    constraint: "pin",
    message: "The sketch proposal changed the measured node dimensions",
  });
}

/** The outer measured stage can still check the composed repaired drawing. */
function sketchStart(
  problem: LayoutProblem,
  result: LayoutResult,
  placer: string,
  deferIncompatible: boolean | undefined,
) {
  if (compatibleAttachments(problem, result))
    return { problem, original: result };
  if (!deferIncompatible) return rejectSketchProposal(placer);
  const original: LayoutResult = {
    ...result,
    nodes: Object.fromEntries(
      problem.nodes.map(({ id, width, height }) => [
        id,
        [result.nodes[id][0], result.nodes[id][1], width, height],
      ]),
    ),
  };
  return { problem, original, repairedAttachments: true as const };
}

/** Optional preferred-pin pass after an engine places the boxes. */
export async function placeSketch(
  source: SourceMap,
  problem: LayoutProblem,
  placer: Placer,
  measurer: Measurer,
  refinement?: RouteRefinement,
  sizingWidthEm?: number,
  deferIncompatible?: boolean,
): Promise<PlacementOutcome> {
  const outcome = await place(problem, placer);
  if (outcome.kind !== "placed") return outcome;
  const sketch = sketchStart(
    problem,
    outcome.result,
    placer.name,
    deferIncompatible,
  );
  const graph = problemGraph(problem);
  const diagnostics = sketchConflicts(problem);
  const routes = routeDrawings(
    source,
    graph,
    sketch.original,
    measurer,
    refinement,
    checkConstraints,
  );
  return {
    ...outcome,
    routes,
    sketch,
    dropped: diagnostics.hints,
    unsupported: outcome.unsupported.filter((hint) => hint.kind !== "pin"),
    result: chooseSketch(routes, problem, sizingWidthEm, diagnostics.record),
  };
}
