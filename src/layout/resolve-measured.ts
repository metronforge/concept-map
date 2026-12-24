import { drawingSize } from "./width.js";
import type { SourceMap } from "../schema.js";
import type { Measurer } from "./ports.js";
import type { LayoutGraph, LayoutResult } from "./types.js";
import { resolveGeometry } from "./resolve.js";
import type { NodeTextMeasurer } from "./occupied-extent.js";

/** Preserve measured label boxes before annotation placement consumes them. */
export function resolveMeasured(
  source: SourceMap,
  graph: LayoutGraph,
  result: LayoutResult,
  measurer: Measurer,
  nodeText?: NodeTextMeasurer,
) {
  const resolved = resolveGeometry(
    source,
    graph,
    result,
    measurer.measure.bind(measurer),
    nodeText,
    drawingSize(measurer),
  );
  resolved.measurement = {
    name: measurer.name,
    labels: Object.fromEntries(
      graph.edges.flatMap((e) => {
        if (!e.label) return [];
        const { text, ...size } = e.label;
        return [[e.id, size]];
      }),
    ),
  };
  return resolved;
}
