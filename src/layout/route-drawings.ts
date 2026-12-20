import type { ResolvedMap, SourceMap } from "../schema.js";
import type { Measurer } from "./ports.js";
import type { LabelSize, LayoutGraph, LayoutResult } from "./types.js";
import { resolveMeasured } from "./resolve-measured.js";
import { placeAnnotations } from "./stages/placement.js";
import { routingFacts } from "./route-facts.js";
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

/** Resolve and place each route attempt once. A stage can also inspect the
 * refined annotation positions, with the same fixed nodes and font sizes. */
export function routeDrawings(
  source: SourceMap,
  graph: LayoutGraph,
  measurer: Measurer,
  refinement?: RouteRefinement,
  constraints?: Parameters<typeof routingFacts>[3],
) {
  return (result: LayoutResult) => {
    const map = placeAnnotations(
      resolveMeasured(source, graph, result, measurer),
    );
    const measureLabel = drawingMeasurer(map, measurer, refinement);
    const facts = (drawing: ResolvedMap) =>
      routingFacts(source, drawing, { measureLabel }, constraints);
    return { raw: facts(map), refined: () => facts(refine(map, measureLabel)) };
  };
}
