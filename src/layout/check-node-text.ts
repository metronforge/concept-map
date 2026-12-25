import type { ResolvedMap, SourceMap } from "@metronforge/concept-map";
import { estimateNodeText } from "./stages/estimate-node-text.js";
import {
  nodeTextFit,
  type NodeTextMeasurement,
  type NodeTextOverflow,
  type NodeTextVariant,
} from "./stages/node-text-fit.js";

/**
 * Independently check node labels and tags for every scenario against drawn boxes.
 * Defaults to estimated SSR bounds; findings never affect check() or strict layout.
 */
export function checkNodeText(
  source: SourceMap | ResolvedMap,
  resolved: ResolvedMap,
  measure: (variant: NodeTextVariant) => NodeTextMeasurement = (variant) =>
    estimateNodeText(resolved, variant, 10.5),
): NodeTextOverflow[] {
  return nodeTextFit(source, resolved, measure);
}
