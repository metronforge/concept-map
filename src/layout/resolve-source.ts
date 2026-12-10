import type { ResolvedMap, SourceMap } from "../schema.js";
import { validateReferences } from "../schema/references.js";
import { fontTableMeasurer } from "./measure.js";
import type { Measurer } from "./ports.js";
import {
  measuredSourceProblem,
  problemGraph,
  type ObserveSourceMeasurement,
} from "./build-problem.js";
import { reportUnsupportedHints } from "./hints.js";
import { asPlacer } from "./legacy.js";
import { placeWithHints } from "./place-with-hints.js";
import { checkConstraints } from "./stages/constraints.js";
import { resolveMeasured } from "./resolve-measured.js";
import { placedNodeText } from "./measured-node-text.js";
import type { RouteRefinement } from "./inspect-routes.js";
import type { LayoutEngine, LayoutOptions } from "./types.js";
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
  options: LayoutOptions & { observe?: ObserveSourceMeasurement },
  refinement?: RouteRefinement,
) {
  const placer = asPlacer(engine);
  const capture =
    !options.observe &&
    measurer !== fontTableMeasurer &&
    (map.layout?.hints.length || Object.keys(map.lanes).length)
      ? await (await import("./width-identity.js")).observeSource()
      : undefined;
  const problem = measuredSourceProblem(
    map,
    measurer,
    options.intent,
    refinement?.widthEm,
    options.observe ?? capture?.observe,
  );
  const graph = problemGraph(problem);
  let outcome: Awaited<ReturnType<typeof placeWithHints>>;
  try {
    outcome = await placeWithHints(
      map,
      problem,
      placer,
      measurer,
      refinement,
      refinement ? undefined : options.widthEm,
    );
  } finally {
    capture?.release();
  }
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
  options: LayoutOptions,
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
  validateDrawing(map, resolved, placer);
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
