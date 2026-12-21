import type { SourceMap } from "../schema.js";
import type { LayoutResult } from "./types.js";
import type { NodeTextMeasurer } from "./occupied-extent.js";
import { byDrawing } from "./drawing-cache.js";
import { bounds } from "./geometry.js";
import { occupiedNodeExtents } from "./occupied-extent.js";
import { TEXT } from "./node-attachments.js";
import { routingGeometry } from "./route/channel-geometry.js";

export type SketchGeometry = ReturnType<typeof sketchGeometry>;
export type TextAt = (nodes: LayoutResult["nodes"]) => NodeTextMeasurer;

/** A width pass fixes the host metrics, including the current text floor.
 * Reuse the positioned bounds across placement and routing. */
export function sketchGeometry(source: SourceMap, textAt: TextAt) {
  const geometry = byDrawing((nodes: LayoutResult["nodes"]) => {
    const extents = occupiedNodeExtents(source, TEXT, nodes, textAt(nodes));
    const entries = Object.entries(extents);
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
      ...routingGeometry(nodes, extents, text),
    };
  });
  // Compare the same text scale after the resolver translates the boxes.
  return Object.assign(geometry, { textAt });
}
