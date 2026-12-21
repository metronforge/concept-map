import type { ResolvedMap, SourceMap } from "../schema.js";
import type { Measurer } from "./ports.js";
import type {
  LabelSize,
  LayoutBox,
  LayoutGraph,
  LayoutResult,
} from "./types.js";
import { resolveMeasured } from "./resolve-measured.js";
import { labels, TEXT } from "./stages/drawn.js";
import { placeAnnotations } from "./stages/placement.js";
import { byDrawing } from "./drawing-cache.js";
import { routesWithCrossings } from "./route-facts.js";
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

export type RouteDrawings = ReturnType<typeof routeDrawings>;

/** Share engine and incumbent facts across proposals and composed stages.
 * Refine lazily: a failed raw sketch needs no second set of annotations. */
export function routeDrawings(
  source: SourceMap,
  graph: LayoutGraph,
  original: LayoutResult,
  measurer: Measurer,
  refinement?: RouteRefinement,
) {
  const resolve = byDrawing((result: LayoutResult) =>
    resolveMeasured(source, graph, result, measurer),
  );
  const measure = byDrawing((map: ResolvedMap) =>
    drawingMeasurer(map, measurer, refinement),
  );
  const draw = byDrawing((result: LayoutResult) => {
    const reserved = resolve(result);
    return routeFacts(source, placeAnnotations(reserved), measure(reserved));
  });
  return {
    source,
    graph,
    original,
    measurer,
    refinement,
    draw,
    measure,
    resolve,
  };
}

/** After boxes move, compare channel and stretched routes with room for
 * the displayed label at its raw baseline, before refinement recentres it. */
export function alignedDrawings(routes: RouteDrawings): RouteDrawings {
  if (!routes.refinement) return routes;
  const draw = byDrawing((result: LayoutResult) => {
    const reserved = routes.resolve(result);
    const host = routes.measure(reserved);
    const ink = labels(reserved, TEXT, host.measure.bind(host)).map(
      ({ box }): LayoutBox => [...box],
    );
    const map = placeAnnotations(reserved, undefined, undefined, ink);
    return routeFacts(routes.source, map, host);
  });
  return { ...routes, draw };
}

function routeFacts(
  source: SourceMap,
  map: ResolvedMap,
  measureLabel: Measurer,
) {
  const raw = routesWithCrossings(source, map, { measureLabel });
  let final: typeof raw;
  return {
    raw,
    refined: () =>
      (final ??= routesWithCrossings(
        source,
        refine(map, measureLabel),
        { measureLabel },
        raw,
      )),
  };
}
