import type { ResolvedMap } from "../../schema.js";
import { measureLabel } from "../measure.js";
import type { NodeTextMeasurement, NodeTextVariant } from "./node-text-fit.js";

/** Estimate the default SSR positions and CSS fonts, before browser fitting. */
export function estimateNodeText(
  map: ResolvedMap,
  variant: NodeTextVariant,
  minimum: number,
): NodeTextMeasurement {
  const node = map.nodes[variant.node];
  const [x, y, , h] = node.box;
  const tag = variant.kind === "tag";
  const fontSize = Math.max(tag ? 9.5 : 12.5, minimum);
  const text = variant.text.replace(/[\t\r\n ]+/g, " ").replace(/^ | $/g, "");
  const size = measureLabel(text, {
    fontSize,
    mono: tag || !!node.mono,
    letterSpacing: tag ? 0.05 * fontSize : 0,
  });
  const baseline = y + (tag ? 32 : node.tag ? 17 : h / 2 + 4.5);
  return {
    box: [x + 10, baseline - (size.height * 5) / 6, size.width, size.height],
    fontSize,
    measurement: "estimated",
    uncertainty: 0,
  };
}
