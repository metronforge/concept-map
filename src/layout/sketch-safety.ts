import type { SourceMap } from "../schema.js";
import type { LayoutGraph, LayoutResult } from "./types.js";
import type { Measurer } from "./ports.js";
import {
  routeDrawings,
  type RouteDrawings,
  type RouteRefinement,
} from "./route-drawings.js";
import { requiredPins } from "./inspect-routes.js";
import { checkConstraints } from "./stages/constraints.js";
import { crossingPairs } from "./stages/contacts.js";
import { screenDrawing, routingPolicy } from "./screen-drawing.js";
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
    routeDrawings(
      source,
      graph,
      original,
      measurer,
      refinement,
      checkConstraints,
    ),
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
  };
  const engine = draw(original);
  return (incumbent: LayoutResult, candidate: LayoutResult) => {
    const before = draw(incumbent);
    const after = draw(candidate);
    const raw = screenDrawing(
      withCrossings(after.raw),
      [withCrossings(before.raw), withCrossings(engine.raw)],
      { ...policy, constraint: (c) => !c.holds },
    );
    return (
      raw.safe &&
      (!refinement ||
        screenDrawing(
          withCrossings(after.refined()),
          [withCrossings(before.refined()), withCrossings(engine.refined())],
          policy,
        ).safe)
    );
  };
}
