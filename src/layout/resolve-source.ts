import { attach } from "./resolve.js";
import type { Published } from "./final-drawing.js";
import type { ResolvedMap, SourceMap } from "../schema.js";
import { validateReferences } from "../schema/references.js";
import type { Measurer } from "./ports.js";
import { measuredSourceProblem, problemGraph } from "./build-problem.js";
import { reportUnsupportedHints } from "./hints.js";
import { asPlacer } from "./legacy.js";
import { placeWithHints } from "./place-with-hints.js";
import { checkConstraints } from "./stages/constraints.js";
import type { RouteRefinement } from "./inspect-routes.js";
import type { LayoutEngine, LayoutResult } from "./types.js";
import type { DrawingOptions } from "./work.js";
import {
  EngineFailedError,
  ResultRejectedError,
  UnsupportedConstraintsError,
} from "./errors.js";
import { placeMeasuredAnnotations } from "./place-measured-annotations.js";
import { resolveMeasured } from "./resolve-measured.js";
import { placedNodeText } from "./measured-node-text.js";

export async function resolveSource(
  map: SourceMap,
  engine: LayoutEngine,
  measurer: Measurer,
  options: DrawingOptions,
  refinement?: RouteRefinement,
) {
  if (map.kinds && Object.values(map.kinds).some((k) => k.shape))
    map = Object.assign({}, map, {
      [attach]: (await import("./attach-outline.js")).attachOutlines,
    });
  const placer = asPlacer(engine);
  const problem = {
    ...measuredSourceProblem(map, measurer, options.intent),
    attempt: options.attempt,
    reportHintDefects: options.reportHintDefects,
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
  return finishSource(
    map,
    graph,
    placer.name,
    measurer,
    options,
    outcome,
    refinement,
  );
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
  refinement?: RouteRefinement,
) {
  const placement = requirePlacement(outcome);
  reportUnsupportedHints(
    placement.unsupported,
    options.onUnsupportedHints,
    placement.dropped,
  );
  const { routes, sketch } = placement;
  const publish = (result: LayoutResult): Published => {
    const text = placedNodeText(map, result.nodes, measurer);
    const resolved = resolveMeasured(map, graph, result, measurer, text);
    if (!routes) validateDrawing(map, resolved, placer);
    const drawing = placeMeasuredAnnotations(
      resolved,
      measurer,
      refinement,
      routes?.displayedLabels?.(resolved),
    );
    if (routes?.preferred?.result === result)
      return { ...drawing, preferredBefore: publish(routes.preferred.before) };
    return drawing;
  };
  return {
    ...publish(placement.result),
    routes: routes && {
      ...routes,
      publish,
      reportHintDefects: options.reportHintDefects,
    },
    sketch,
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
