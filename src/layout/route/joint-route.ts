import type { LayoutGraph, LayoutPoint, LayoutResult } from "../types.js";
import { channelInput } from "./channel-input.js";
import { routeChannelLayout } from "./channel-layout.js";

/** Route a joint placement once, preserving exact engine boundary attachments.
 * The caller still checks raw and refined geometry before accepting it. */
export function routeJointSketch(
  graph: LayoutGraph,
  original: LayoutResult,
  nodes: LayoutResult["nodes"],
  viewBox: LayoutPoint,
): LayoutResult | null {
  const input = channelInput(graph, original, nodes);
  if (!input) return null;
  for (const edge of input.edges) {
    const points = original.edges[edge.id].points;
    for (const [terminal, point] of [
      [edge.from, points[0]],
      [edge.to, points.at(-1)!],
    ] as const) {
      const before = original.nodes[terminal.id];
      const after = nodes[terminal.id];
      for (const axis of [0, 1]) {
        // Do not use an error band: only an exact engine boundary qualifies.
        // Keep translated external offsets and tangential positions intact.
        if (point[axis] === before[axis]) terminal.point[axis] = after[axis];
        else if (point[axis] === before[axis] + before[axis + 2])
          terminal.point[axis] = after[axis] + after[axis + 2];
      }
    }
  }
  return routeChannelLayout(graph, original, nodes, viewBox, input);
}
