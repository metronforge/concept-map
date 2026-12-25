import { derive as frame, type Frame } from "./model/frame.js";
import type { PlayerState } from "./model/state.js";
import type { ResolvedMap } from "./schema.js";
import { shape, rim } from "./schema/outline.js";
export type { Frame, Badge, LogLine } from "./model/frame.js";

/** Bind visit positions to the same outline as routing without loading
 * schema code into the playback model. */
export function derive(
  map: ResolvedMap,
  state: PlayerState,
  options: { labelsInPanel?: boolean; textSize?: number } = {},
): Frame {
  return frame(map, state, options, (node, at) =>
    rim(shape(map, node), node.box, at),
  );
}
