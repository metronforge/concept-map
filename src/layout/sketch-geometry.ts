import type { SourceMap } from "../schema.js";
import type { LayoutResult } from "./types.js";
import type { NodeTextMeasurer } from "./occupied-extent.js";
import { byDrawing } from "./drawing-cache.js";
import { bounds } from "./geometry.js";
import { occupiedNodeExtents } from "./occupied-extent.js";
import { TEXT } from "./node-attachments.js";
import type { ChannelGeometry } from "./route/channel-layout.js";
import { lineGap } from "./stages/contacts.js";

export type SketchGeometry = ReturnType<typeof sketchGeometry>;
export type TextAt = (nodes: LayoutResult["nodes"]) => NodeTextMeasurer;

/** Arrows attach to their own boxes and avoid the text on other boxes. */
function routingGeometry(
  nodes: LayoutResult["nodes"],
  text: LayoutResult["nodes"],
): ChannelGeometry {
  const shapes = Object.entries(text).map(([id, box]) => ({ id, box }));
  const overhangs = shapes.filter(({ id, box }) =>
    box.some((v, i) => v !== nodes[id][i]),
  );
  if (!overhangs.length) return {};
  return {
    obstacles: (edge) =>
      edge
        ? shapes.map((node) =>
            node.id === edge.from.id || node.id === edge.to.id
              ? { id: node.id, box: nodes[node.id] }
              : node,
          )
        : shapes,
    // Moving a third box's text can obstruct a path with two fixed ports.
    blocked: (route, moved) =>
      !!route &&
      overhangs.some(
        ({ id, box }) =>
          moved(id) && lineGap({ lines: [route.points], error: 0 }, box) <= 0,
      ),
  };
}

/** A width pass fixes the host metrics, including the current text floor.
 * Reuse the positioned bounds across placement and routing. */
export function sketchGeometry(source: SourceMap, textAt: TextAt) {
  const geometry = byDrawing((nodes: LayoutResult["nodes"]) => {
    const entries = Object.entries(
      occupiedNodeExtents(source, TEXT, nodes, textAt(nodes)),
    );
    // Project the same measured parts for rows that reserve only the
    // rectangle and its text. Visits keep their existing reservation.
    const text = Object.fromEntries(
      entries.map(([id, { parts }]) => [
        id,
        bounds(
          parts.flatMap((part) =>
            part.id.startsWith("node:") || part.id.startsWith("node-text:")
              ? [part.box]
              : [],
          ),
        ),
      ]),
    );
    return {
      occupied: Object.fromEntries(
        entries.map(([id, extent]) => [id, extent.box]),
      ),
      text,
      ...routingGeometry(nodes, text),
    };
  });
  // Compare the same text scale after the resolver translates the boxes.
  return Object.assign(geometry, { textAt });
}
