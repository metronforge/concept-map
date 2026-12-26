import type { ResolvedMap } from "../../schema.js";
import { distance, outline, shape } from "../../schema/outline.js";
import type { LayoutPoint, LayoutResult } from "../types.js";
import { channelPort } from "./channel-port.js";

type End = "from" | "to";

export function orthogonal(points: readonly (readonly [number, number])[]) {
  return points
    .slice(1)
    .every(([x, y], i) => x === points[i][0] || y === points[i][1]);
}

/** Extend a routed outline port back to its engine box for channel searching. */
export function boxPorts(map: ResolvedMap, id: string, path: LayoutPoint[]) {
  const points = [...path];
  for (const end of ["from", "to"] as const) {
    const nodeId = map.edges[id][end];
    const node = map.nodes[nodeId];
    if (!shape(map, node)) continue;
    const side = portSide(path, end);
    const { point } = channelPort(nodeId, node.box, side);
    const tangent = side === "left" || side === "right" ? 1 : 0;
    const index = end === "from" ? 0 : path.length - 1;
    point[tangent] = path[index][tangent];
    points[index] = point;
  }
  return points;
}

function portSide(path: LayoutPoint[], end: End) {
  const anchor = end === "from" ? path[0] : path.at(-1)!;
  const next = end === "from" ? path[1] : path.at(-2)!;
  const dx = next[0] - anchor[0],
    dy = next[1] - anchor[1];
  if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? "left" : "right";
  return dy < 0 ? "top" : "bottom";
}

export function outlinePortsHold(map: ResolvedMap, result: LayoutResult) {
  return Object.entries(result.edges).every(
    ([id, { points }]) =>
      orthogonal(points) &&
      (["from", "to"] as const).every((end) => {
        const node = map.nodes[map.edges[id][end]];
        const kind = shape(map, node);
        if (!kind) return true;
        const point = end === "from" ? points[0] : points.at(-1)!;
        // This is an exactness check, stricter than the general route diagnostic.
        return Math.abs(distance(outline(kind, node.box), point)) <= 0.5;
      }),
  );
}
