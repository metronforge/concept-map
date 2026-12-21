import type { SourceMap } from "../schema.js";
import type { LayoutGraph, LayoutResult } from "./types.js";
import type { Measurer } from "./ports.js";
import {
  routeDrawings,
  type RouteDrawings,
  type RouteRefinement,
  type Winner,
} from "./route-drawings.js";
import { requiredPins } from "./inspect-routes.js";
import {
  constraintRule,
  drawingDeferred,
  annotationPolicy,
} from "./drawing-constraints.js";
import { routingPolicy } from "./screen-drawing.js";
import { nodeTextAt } from "./measured-node-text.js";
import { boxesOf } from "./occupied-extent.js";
import type { TextAt } from "./sketch-geometry.js";
import { sketchScreen } from "./sketch-screen.js";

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

export function sketchSafety(routes: RouteDrawings) {
  return measuredSketchSafety(
    routes,
    nodeTextAt(routes.source, routes.measurer),
  );
}

export function measuredSketchSafety(
  { source, draw, original, refinement }: RouteDrawings,
  textAt: TextAt,
) {
  const policy = {
    ...routingPolicy,
    pinned: requiredPins(source),
    crossings: true,
    constraint: constraintRule(drawingDeferred),
  };
  return sketchScreen(
    original,
    (item) => {
      const drawing = draw(item);
      const map = drawing.raw.map;
      const text = textAt(boxesOf(map));
      return { ...drawing, text };
    },
    policy,
    refinement && annotationPolicy(policy),
  );
}

/** Start ordinary comparisons at the first safe repair. A broken engine's
 * bend count must not disqualify a better repair later in the same list. */
export function feasibleStart(
  incumbent: LayoutResult,
  candidates: (LayoutResult | null)[],
  safe: ReturnType<typeof sketchSafety>,
  winners: Winner[],
) {
  if (safe.feasible(incumbent)) return incumbent;
  const repair = candidates.find((c) => c && safe(incumbent, c));
  if (repair) winners.push(["placement", repair]);
  return repair;
}
