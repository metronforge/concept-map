import type { ResolvedMap, SourceMap } from "../schema.js";
import type { LayoutResult } from "./types.js";
import type { Measurer } from "./ports.js";
import { nodeTextBounds } from "./node-text-variants.js";
import { drawingSize } from "./width.js";
import { positionedNodeText } from "./stages/positioned-node-text.js";

/** Compose host font metrics with the shared positioned scenario estimates. */
export function measuredNodeText(
  map: Pick<ResolvedMap, "nodes" | "kinds"> & Pick<SourceMap, "scenarios">,
  measurer: Measurer,
) {
  const measure = measurer.measure.bind(measurer);
  const scale = drawingSize(measurer) / 10.5;
  return nodeTextBounds(map, (variant) =>
    positionedNodeText(map, variant, 10.5, measure, scale),
  );
}

/** Measure engine positions before the resolver translates the drawing. */
export function placedNodeText(
  source: SourceMap,
  boxes: LayoutResult["nodes"],
  measurer: Measurer,
) {
  return measuredNodeText(
    {
      scenarios: source.scenarios,
      kinds: source.kinds,
      nodes: Object.fromEntries(
        Object.entries(source.nodes).map(([id, node]) => [
          id,
          { ...node, box: boxes[id] },
        ]),
      ),
    },
    measurer,
  );
}

/** Bind one width pass before handing the sketch to the on-demand solver. */
export function nodeTextAt(source: SourceMap, measurer: Measurer) {
  return (nodes: LayoutResult["nodes"]) =>
    placedNodeText(source, nodes, measurer);
}
