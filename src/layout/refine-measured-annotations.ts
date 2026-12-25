import type { ResolvedMap } from "../schema.js";
import type { Measurer } from "./ports.js";
import { measuredNodeText } from "./measured-node-text.js";
import { refineLayout } from "./stages/refine.js";

/** Recompute occupied node ink at the final width before refining annotations. */
export function refineMeasuredAnnotations(
  map: ResolvedMap,
  measurer: Measurer,
) {
  return refineLayout(map, measurer, measuredNodeText(map, measurer));
}
