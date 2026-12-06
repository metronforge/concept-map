import type { ResolvedMap } from "../schema.js";
import type { Measurer } from "./ports.js";
import { nodeTextBounds } from "./node-text-variants.js";
import { estimateNodeText } from "./stages/estimate-node-text.js";

/** Compose host font metrics with the shared positioned scenario estimates. */
export function measuredNodeText(map: ResolvedMap, measurer: Measurer) {
  const measure = measurer.measure.bind(measurer);
  return nodeTextBounds(map, (variant) =>
    estimateNodeText(map, variant, 10.5, measure),
  );
}
