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
  scale = 1,
): NodeTextMeasurement {
  const node = map.nodes[variant.node];

  const tag = variant.kind === "tag";
  const fontSize = Math.max(tag ? 9.5 : 12.5, minimum);
  const position = nodeText(map, node, Math.max(12.5, minimum) * scale);
  const [x, baseline] = position[tag ? "tag" : "main"];
  const result = positionedText(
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
  if (position.centered) result.box[0] -= result.box[2] / 2;
  return { ...result, fontSize: fontSize * scale };
}
