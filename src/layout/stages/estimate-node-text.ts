import type { ResolvedMap } from "../../schema.js";
import type { LabelMeasurer } from "../measurement.js";
import type { NodeTextVariant } from "./node-text-fit.js";
import { measureLabel } from "../measure.js";
import { positionedNodeText } from "./positioned-node-text.js";
export function estimateNodeText(
  map: ResolvedMap,
  variant: NodeTextVariant,
  minimum: number,
  measure: LabelMeasurer = measureLabel,
  scale = 1,
) {
  return positionedNodeText(map, variant, minimum, measure, scale);
}
