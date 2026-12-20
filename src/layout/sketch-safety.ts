import type { SourceMap } from "../schema.js";
import type { LayoutGraph, LayoutResult } from "./types.js";
import type { Measurer } from "./ports.js";
import {
  routeDrawings,
  type RouteDrawings,
  type RouteRefinement,
} from "./route-drawings.js";
import { requiredPins } from "./inspect-routes.js";
import {
  constraintRule,
  drawingDeferred,
  refinementDeferred,
} from "./drawing-constraints.js";
import { crossingPairs } from "./stages/contacts.js";
import {
  brokenConstraints,
  screenDrawing,
  routingPolicy,
} from "./screen-drawing.js";
import type { DrawingFacts } from "./route-facts.js";

function withCrossings(facts: DrawingFacts) {
  facts.crossings ??= crossingPairs(facts.input.shapes).count;
  return facts;
}

/** Each proposal keeps the current winner and the engine as independent
 * references. Only the raw sketch checks required constraints. */
export function safeSketch(
  source: SourceMap,
  graph: LayoutGraph,
  original: LayoutResult,
  candidate: LayoutResult,
  measurer: Measurer,
  refinement?: RouteRefinement,
  incumbent = original,
): boolean {
  return sketchSafety(
    routeDrawings(source, graph, original, measurer, refinement),
  )(incumbent, candidate);
}

export function sketchSafety({
  source,
  draw,
  original,
  refinement,
}: RouteDrawings) {
  const policy = {
    ...routingPolicy,
    pinned: requiredPins(source),
    crossings: true,
    constraint: constraintRule(drawingDeferred),
  };
  const refined = { ...policy, constraint: constraintRule(refinementDeferred) };
  const engine = draw(original);
  const safe = (incumbent: LayoutResult, candidate: LayoutResult) => {
    const before = draw(incumbent);
    const after = draw(candidate);
    const raw = screenDrawing(
      withCrossings(after.raw),
      [withCrossings(before.raw), withCrossings(engine.raw)],
      policy,
    );
    return (
      raw.safe &&
      (!refinement ||
        screenDrawing(
          withCrossings(after.refined()),
          [withCrossings(before.refined()), withCrossings(engine.refined())],
          refined,
        ).safe)
    );
  };
  safe.feasible = (result: LayoutResult) =>
    !brokenConstraints(draw(result).raw, policy).length;
  return safe;
}

/** Start ordinary comparisons at the first safe repair. A broken engine's
 * bend count must not disqualify a better repair later in the same list. */
export function feasibleStart(
  incumbent: LayoutResult,
  candidates: (LayoutResult | null)[],
  safe: ReturnType<typeof sketchSafety>,
) {
  return safe.feasible(incumbent)
    ? incumbent
    : candidates.find((c) => c && safe(incumbent, c));
}
