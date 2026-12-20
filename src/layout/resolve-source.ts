import type { ResolvedMap, SourceMap } from "../schema.js";
import { validateReferences } from "../schema/references.js";
import type { Measurer } from "./ports.js";
import { measuredSourceProblem, problemGraph } from "./build-problem.js";
import { reportUnsupportedHints } from "./hints.js";
import { asPlacer } from "./legacy.js";
import { placeWithHints } from "./place-with-hints.js";
import { checkConstraints } from "./stages/constraints.js";
import { resolveMeasured } from "./resolve-measured.js";
import { placedNodeText } from "./measured-node-text.js";
import type { RouteRefinement } from "./inspect-routes.js";
import type { LayoutEngine } from "./types.js";
import type { DrawingOptions } from "./work.js";
import {
  EngineFailedError,
  ResultRejectedError,
  UnsupportedConstraintsError,
} from "./errors.js";
import { placeMeasuredAnnotations } from "./place-measured-annotations.js";

export async function resolveSource(
  map: SourceMap,
  engine: LayoutEngine,
  measurer: Measurer,
  options: DrawingOptions,
  refinement?: RouteRefinement,
) {
  const placer = asPlacer(engine);
  const problem = {
    ...measuredSourceProblem(map, measurer, options.intent),
    attempt: options.attempt,
  };
  const graph = problemGraph(problem);
  const outcome = await placeWithHints(
    map,
    problem,
    placer,
    measurer,
    refinement,
    refinement ? undefined : options.widthEm,
  );
  return finishSource(map, graph, placer.name, measurer, options, outcome);
}

function requirePlacement(outcome: Awaited<ReturnType<typeof placeWithHints>>) {
  if (outcome.kind === "engine-failed") throw new EngineFailedError(outcome);
  if (outcome.kind === "unsupported-constraints")
    throw new UnsupportedConstraintsError(outcome);
  return outcome;
}

function finishSource(
  map: SourceMap,
  graph: ReturnType<typeof problemGraph>,
  placer: string,
  measurer: Measurer,
  options: DrawingOptions,
  outcome: Awaited<ReturnType<typeof placeWithHints>>,
) {
  const placement = requirePlacement(outcome);
  reportUnsupportedHints(
    placement.unsupported,
    options.onUnsupportedHints,
    placement.dropped,
  );
  const { result } = placement;
  const text = placedNodeText(map, result.nodes, measurer);
  const resolved = resolveMeasured(map, graph, result, measurer, text);
  // A sketch still has a joint proposal. validateDrawing checks its final choice.
  if (!placement.sketch) validateDrawing(map, resolved, placer);
  return {
    resolved: placeMeasuredAnnotations(resolved, measurer),
    sketch: placement.sketch,
  };
}

export function validateDrawing(
  map: SourceMap,
  resolved: ResolvedMap,
  placer: string,
) {
  const rejected = checkConstraints(map, resolved).find(
    (c) => c.strength === "required" && c.holds === false,
  );
  if (rejected)
    throw new ResultRejectedError({
      placer,
      constraint: rejected.kind,
      message: rejected.message,
    });
  validateReferences(resolved);
}
