import type { SourceMap } from "../schema.js";
import type { LayoutResult } from "./types.js";
import type { NodeTextMeasurer } from "./occupied-extent.js";
import { attachmentGeometry } from "./route/channel-geometry.js";

export type SketchGeometry = ReturnType<typeof sketchGeometry>;
export type TextAt = (nodes: LayoutResult["nodes"]) => NodeTextMeasurer;

/** Compare the same text scale after the resolver translates the boxes. */
export function sketchGeometry(source: SourceMap, textAt: TextAt) {
  return Object.assign(attachmentGeometry(source, textAt), { textAt });
}
