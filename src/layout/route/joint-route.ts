import { attachmentSources } from "../build-problem.js";
import { attachmentGeometry } from "./channel-geometry.js";
import type { Constraint } from "../problem.js";
import type { LayoutPoint, LayoutResult } from "../types.js";
import { channelInput } from "./channel-input.js";
import { routeChannelLayout, type ChannelGraph } from "./channel-layout.js";
import { orderJointPorts } from "./joint-port-order.js";
import { jointPorts } from "./joint-ports.js";
import { turnJointPorts } from "./joint-turns.js";

/** Route a joint placement once, turning stale sides and ordering shared slots.
 * The caller still checks raw and refined geometry before accepting it. */
export function routeJointSketch(
  graph: ChannelGraph,
  original: LayoutResult,
  nodes: LayoutResult["nodes"],
  viewBox: LayoutPoint,
  constraints: readonly Constraint[] = [],
): LayoutResult | null {
  const ports = jointPorts(graph, original);
  const input = channelInput(graph, ports, nodes);
  if (!input) return null;
  for (const edge of input.edges) {
    const points = ports.edges[edge.id].points;
    for (const [terminal, point] of [
      [edge.from, points[0]],
      [edge.to, points.at(-1)!],
    ] as const) {
      const before = original.nodes[terminal.id];
      const after = nodes[terminal.id];
      for (const axis of [0, 1]) {
        // Inward engine roundoff was repaired before classifying the sides.
        // Keep translated external offsets and tangential positions intact.
        if (point[axis] === before[axis]) terminal.point[axis] = after[axis];
        else if (point[axis] === before[axis] + before[axis + 2])
          terminal.point[axis] = after[axis] + after[axis + 2];
      }
    }
  }
  turnJointPorts(input, original, nodes, constraints);
  orderJointPorts(input, nodes);
  const source = !graph.geometry && attachmentSources.get(graph.nodes);
  if (source) graph = { ...graph, geometry: attachmentGeometry(source) };
  return routeChannelLayout(graph, original, nodes, viewBox, input);
}
