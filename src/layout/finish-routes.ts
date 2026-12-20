import type { ResolvedMap } from "../schema.js";
import type { RouteHistory } from "./route-drawings.js";
import type { LayoutResult } from "./types.js";
import { resolveMeasured } from "./resolve-measured.js";
import { placedNodeText } from "./measured-node-text.js";
import { placeMeasuredAnnotations } from "./place-measured-annotations.js";
import { refineMeasuredAnnotations } from "./refine-measured-annotations.js";
import { jointSafety } from "./joint-safety.js";
import { routingPolicy } from "./screen-drawing.js";
import { finalDrawing, publicationPolicy } from "./final-drawing.js";
import { atWidth } from "./width.js";

function published(routes: RouteHistory, result: LayoutResult) {
  const { source, graph, measurer, refinement } = routes;
  const text = placedNodeText(source, result.nodes, measurer);
  const map = resolveMeasured(source, graph, result, measurer, text);
  const raw = placeMeasuredAnnotations(map, measurer);
  if (!refinement) return raw;
  const measure = atWidth(refinement.measurer, raw, refinement.widthEm);
  return refineMeasuredAnnotations(raw, measure);
}

/** Free and stated routing need the final check without the joint solver. */
export function finishDrawing(routes: RouteHistory, existing: ResolvedMap) {
  const { source, original, winners, measurer, refinement } = routes;
  if (!winners.length) return { resolved: existing, hints: [] };
  const draw = (result: LayoutResult) => {
    const map = published(routes, result);
    // A responsive retry may already have dropped unsupported free hints.
    if (existing.layout) map.layout = existing.layout;
    return map;
  };
  const engine = draw(original);
  const screen = jointSafety(source, engine, measurer, refinement);
  const policy = publicationPolicy(source, routingPolicy);
  const safe = (map: ResolvedMap) => screen(map, engine, policy);
  return {
    resolved: finalDrawing(existing, existing, winners, engine, draw, safe),
    hints: [],
  };
}
