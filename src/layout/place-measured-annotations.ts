import type { ResolvedMap } from "../schema.js";
import type { Measurer } from "./ports.js";
import { measuredNodeText } from "./measured-node-text.js";
import { placeAnnotations } from "./stages/placement.js";

/** Automatic placement uses the host's node ink as well as its arrow sizes. */
export function placeMeasuredAnnotations(map: ResolvedMap, measurer: Measurer) {
  return placeAnnotations(map, undefined, measuredNodeText(map, measurer));
}
