import type { ResolvedMap, SourceMap } from "../schema.js";
import type { Measurer } from "./ports.js";
import type { LabelSize, LayoutGraph, LayoutResult } from "./types.js";
import { resolveMeasured } from "./resolve-measured.js";
import { placeAnnotations } from "./stages/placement.js";
import { byDrawing } from "./drawing-cache.js";
import { routingFacts, type DrawingFacts } from "./route-facts.js";
import { atWidth } from "./width.js";
import { refine } from "./stages/refine.js";

export interface RouteRefinement {
  measurer: Measurer;
  widthEm: number;
}

/** Refinement only moves annotations. One drawing and width fix the text and
 * style of each edge. Never take sizes from the map's saved metadata. */
export function drawingMeasurer(
  map: ResolvedMap,
  measurer: Measurer,
  refinement?: RouteRefinement,
): Measurer {
  if (!refinement) return measurer;
  const host = atWidth(refinement.measurer, map, refinement.widthEm);
  const labels = new Map<string, LabelSize>();
  return {
    name: host.name,
    measure(text, style) {
      if (style.edge === undefined) return host.measure(text, style);
      const size = labels.get(style.edge) ?? host.measure(text, style);
      labels.set(style.edge, size);
      return size;
    },
  };
}

export type RouteHistory = ReturnType<typeof routeDrawings>;
export type Winner = [
  decision:
    "free" | "placement" | "return" | "shortcut" | "detour" | "relations",
  result: LayoutResult,
];

/** Share engine and incumbent facts across proposals and composed stages.
 * Refine lazily: a failed raw sketch needs no second set of annotations. */
export function routeDrawings(
  source: SourceMap,
  graph: LayoutGraph,
  original: LayoutResult,
  measurer: Measurer,
  refinement?: RouteRefinement,
  constraints?: Parameters<typeof routingFacts>[3],
) {
  const resolve = byDrawing((result: LayoutResult) =>
    resolveMeasured(source, graph, result, measurer),
  );
  const draw = byDrawing((result: LayoutResult) => {
    const map = placeAnnotations(resolve(result));
    const measureLabel = drawingMeasurer(map, measurer, refinement);
    const facts = (drawing: ResolvedMap) =>
      routingFacts(source, drawing, { measureLabel }, constraints);
    let final: DrawingFacts;
    return {
      raw: facts(map),
      refined: () => (final ??= facts(refine(map, measureLabel))),
    };
  });
  return {
    source,
    graph,
    original,
    measurer,
    refinement,
    draw,
    resolve,
    winners: [] as Winner[],
  };
}
