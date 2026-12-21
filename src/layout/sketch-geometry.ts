import type { SourceMap } from "../schema.js";
import type { LayoutResult } from "./types.js";
import type { NodeTextMeasurer } from "./occupied-extent.js";
import { byDrawing } from "./drawing-cache.js";
import { bounds } from "./geometry.js";
import { occupiedNodeExtents } from "./occupied-extent.js";
import { TEXT } from "./node-attachments.js";

export type SketchGeometry = ReturnType<typeof sketchGeometry>;
export type TextAt = (nodes: LayoutResult["nodes"]) => NodeTextMeasurer;

/** A width pass fixes the host metrics, including the current text floor.
 * Reuse the positioned bounds across preferred and joint placement. */
export function sketchGeometry(source: SourceMap, textAt: TextAt) {
  return byDrawing((nodes: LayoutResult["nodes"]) => {
    const entries = Object.entries(
      occupiedNodeExtents(source, TEXT, nodes, textAt(nodes)),
    );
    return {
      occupied: Object.fromEntries(
        entries.map(([id, extent]) => [id, extent.box]),
      ),
      // Project the same measured parts for rows that reserve only the
      // rectangle and its text. Visits keep their existing reservation.
      text: Object.fromEntries(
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
      ),
    };
  });
}
