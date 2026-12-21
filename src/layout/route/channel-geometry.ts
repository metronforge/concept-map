import type { SourceMap } from "../../schema.js";
import type { LayoutPoint, LayoutResult } from "../types.js";
import { byDrawing } from "../drawing-cache.js";
import { TEXT } from "../node-attachments.js";
import {
  occupiedNodeExtents,
  type OccupiedExtent,
} from "../occupied-extent.js";
import { lineGap } from "../stages/contacts.js";
import { segmentCircleGap } from "../stages/plane.js";
import type { ChannelGeometry } from "./channel-layout.js";
import type { Obstacle } from "./channel-grid.js";

/** Relations and free arrows have the same attached circles as sketches. */
export function attachmentGeometry(source: SourceMap) {
  return byDrawing((nodes: LayoutResult["nodes"]) =>
    routingGeometry(nodes, occupiedNodeExtents(source, TEXT, nodes)),
  );
}

/** Keep the rectangle at each port. Elsewhere use the positioned text
 * and each circle separately so the gaps between them stay open. */
export function routingGeometry(
  nodes: LayoutResult["nodes"],
  extents: Record<string, OccupiedExtent>,
  text = nodes,
): ChannelGeometry {
  const shapes: Obstacle[] = Object.entries(extents).flatMap(
    ([id, { parts }]) => [
      { id, box: text[id] },
      ...parts.flatMap(({ box, circle }) =>
        circle ? [{ id, box, circle }] : [],
      ),
    ],
  );
  const overhangs = shapes.filter(
    ({ id, box, circle }) => circle || box.some((v, i) => v !== nodes[id][i]),
  );
  if (!overhangs.length) return {};
  return {
    obstacles: (edge) =>
      edge
        ? shapes.flatMap((shape) => {
            const { id, circle } = shape;
            if (id !== edge.from.id && id !== edge.to.id) return [shape];
            return circle ? [] : [{ id, box: nodes[id] }];
          })
        : shapes,
    blocked: (route, moved) =>
      !!route &&
      overhangs.some(
        (shape) => moved(shape.id) && blocksPath(route.points, shape),
      ),
  };
}

// Moving a third node can obstruct a path with two fixed ports.
function blocksPath(points: LayoutPoint[], { box, circle }: Obstacle) {
  return circle
    ? points.some(
        (b, i) => i > 0 && segmentCircleGap(points[i - 1], b, circle) < 0,
      )
    : lineGap({ lines: [points], error: 0 }, box) <= 0;
}
