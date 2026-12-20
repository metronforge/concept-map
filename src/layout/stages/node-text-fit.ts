import type { ResolvedMap, SourceMap } from "../../schema.js";
import type { Rect } from "./plane.js";
import type { TextMeasurement } from "../text-measurement.js";
import {
  nodeTextVariants,
  type NodeTextVariant,
} from "../node-text-variants.js";

export type { NodeTextVariant } from "../node-text-variants.js";

/** Supplied by a font-table or browser adapter, never by a layout engine. */
export type NodeTextMeasurement = TextMeasurement;

/** Soft containment finding; distances use this text's own em. */
export interface NodeTextOverflow extends NodeTextVariant {
  overflow: { left: number; top: number; right: number; bottom: number };
  measurement: NodeTextMeasurement["measurement"];
  uncertainty: number;
}

/**
 * Judge every base and scenario text variant against the actual drawn box.
 * The adapter measures the requested variant, including any browser fitting.
 * Nominal overflow is reported with its allowance; it is never a hard defect.
 */
export function nodeTextFit(
  source: SourceMap | ResolvedMap,
  resolved: ResolvedMap,
  measure: (variant: NodeTextVariant) => NodeTextMeasurement,
): NodeTextOverflow[] {
  return Object.keys(source.nodes).flatMap((node) =>
    nodeTextVariants(source, node).flatMap((variant) => {
      const result = containment(resolved.nodes[node].box, measure(variant));
      return result ? [{ ...variant, ...result }] : [];
    }),
  );
}

export function containment(box: Rect, text: TextMeasurement) {
  validate(text);
  const [x, y, w, h] = box;
  const [tx, ty, tw, th] = text.box;
  const em = text.fontSize;
  const overflow = {
    left: Math.max(0, (x - tx) / em),
    top: Math.max(0, (y - ty) / em),
    right: Math.max(0, (tx + tw - x - w) / em),
    bottom: Math.max(0, (ty + th - y - h) / em),
  };
  const uncertainty = text.uncertainty / em;
  if (![...Object.values(overflow), uncertainty].every(Number.isFinite))
    throw new RangeError("Invalid node text measurement");
  return Object.values(overflow).some((n) => n > 0)
    ? {
        overflow,
        measurement: text.measurement,
        uncertainty,
      }
    : null;
}

function validate(text: NodeTextMeasurement) {
  if (
    !text.box.every(Number.isFinite) ||
    text.box[2] < 0 ||
    text.box[3] <= 0 ||
    !Number.isFinite(text.fontSize) ||
    text.fontSize <= 0 ||
    !Number.isFinite(text.uncertainty) ||
    text.uncertainty < 0
  )
    throw new RangeError("Invalid node text measurement");
}
