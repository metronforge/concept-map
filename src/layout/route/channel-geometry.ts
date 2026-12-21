import type { SourceMap } from "../../schema.js";
import type { LayoutResult } from "../types.js";
import { byDrawing } from "../drawing-cache.js";
import { TEXT } from "../node-attachments.js";
import {
  occupiedNodeExtents,
  type NodeTextMeasurer,
} from "../occupied-extent.js";
import { bounds } from "../geometry.js";
import type { ChannelGeometry } from "./channel-layout.js";
import type { Obstacle } from "./channel-grid.js";

/** A width pass fixes the displayed text size. Sketches share the same
 * measured parts between placement and routing. Other routes have boxes
 * and attached circles only. */
export function attachmentGeometry(
  source: SourceMap,
  textAt?: (nodes: LayoutResult["nodes"]) => NodeTextMeasurer,
) {
  return byDrawing((nodes: LayoutResult["nodes"]) => {
    const extents = occupiedNodeExtents(source, TEXT, nodes, textAt?.(nodes));
    const occupied: LayoutResult["nodes"] = Object.create(null);
    const text: LayoutResult["nodes"] = textAt ? Object.create(null) : nodes;
    const shapes: Obstacle[] = [];
    for (const [id, { parts, box }] of Object.entries(extents)) {
      occupied[id] = box;
      if (textAt)
        text[id] = bounds(
          parts.flatMap(({ box, circle }) => (circle ? [] : [box])),
        );
      shapes.push({ id, box: text[id] });
      for (const part of parts) if (part.circle) shapes.push({ ...part, id });
    }
    return { occupied, text, ...obstacles(nodes, shapes) };
  });
}

/** An arrow still meets the original rectangle at both ends. */
function obstacles(
  nodes: LayoutResult["nodes"],
  shapes: Obstacle[],
): ChannelGeometry {
  const overhangs = shapes.filter(
    ({ id, box, circle }) => circle || box.some((v, i) => v !== nodes[id][i]),
  );
  if (!overhangs.length) return {};
  return {
    obstacles: (edge) =>
      edge
        ? shapes.flatMap((shape) => {
            const { id, circle } = shape;
            if (id !== edge.from.id && id !== edge.to.id) return shape;
            return circle ? [] : { id, box: nodes[id] };
          })
        : shapes,
    overhangs,
  };
}
