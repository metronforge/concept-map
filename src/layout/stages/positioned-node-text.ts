import type { ResolvedMap } from "../../schema.js";
import type { LabelMeasurer } from "../measurement.js";
import { nodeText } from "../../schema/node-positions.js";
import { positionedText } from "../positioned-text.js";
import type { NodeTextMeasurement, NodeTextVariant } from "./node-text-fit.js";

/** Estimate SSR positions with default CSS sizes and optional host font metrics. */
export function positionedNodeText(
  map: Pick<ResolvedMap, "nodes" | "kinds">,
  variant: NodeTextVariant,
  minimum: number,
  measure: LabelMeasurer,
): NodeTextMeasurement {
  const node = map.nodes[variant.node];

  const tag = variant.kind === "tag";
  const fontSize = Math.max(tag ? 9.5 : 12.5, minimum);
  const [x, baseline] = nodeText(map, node)[tag ? "tag" : "main"];
  return positionedText(
    variant.text,
    {
      fontSize,
      mono: tag || !!node.mono,
      letterSpacing: tag ? 0.05 * fontSize : 0,
    },
    x,
    baseline,
    measure,
  );
}
