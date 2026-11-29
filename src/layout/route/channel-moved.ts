import type { LayoutGraph, LayoutPoint, LayoutResult } from "../types.js";
import { routeLayout } from "./channel-layout.js";

/** Propose channel routes only for arrows whose endpoints moved. */
export function routeMoved(
  graph: LayoutGraph,
  original: LayoutResult,
  nodes: LayoutResult["nodes"],
  viewBox: LayoutPoint,
  pins: ReadonlySet<string> = new Set(),
  perpendicular = false,
): LayoutResult | null {
  const moved = (id: string) =>
    nodes[id].some(
      (coordinate, axis) => coordinate !== original.nodes[id][axis],
    );
  const edges = graph.edges.filter(
    (edge) => moved(edge.from) || moved(edge.to),
  );
  const sides = Object.fromEntries(
    edges.flatMap((edge) => {
      if (!pins.has(edge.from) || !pins.has(edge.to)) return [];
      const from = nodes[edge.from],
        to = nodes[edge.to];
      return [[edge.id, pinnedSides(from, to, perpendicular)]];
    }),
  ) as NonNullable<Parameters<typeof routeLayout>[4]>;
  return edges.length
    ? routeLayout({ ...graph, edges }, original, nodes, viewBox, sides)
    : { ...original, nodes };
}

function pinnedSides(
  from: LayoutResult["nodes"][string],
  to: LayoutResult["nodes"][string],
  perpendicular: boolean,
) {
  const dx = to[0] + to[2] / 2 - from[0] - from[2] / 2;
  const dy = to[1] + to[3] / 2 - from[1] - from[3] / 2;
  const gapX = Math.abs(dx) - (from[2] + to[2]) / 2;
  const gapY = Math.abs(dy) - (from[3] + to[3]) / 2;
  if (perpendicular && gapX > 0 && gapY > 0)
    return { from: dx > 0 ? "right" : "left", to: dy > 0 ? "top" : "bottom" };
  if (Math.abs(dx) >= Math.abs(dy)) {
    if (gapX < 0 && gapY < 0) return { from: "bottom", to: "bottom" };
    return dx >= 0
      ? { from: "right", to: "left" }
      : { from: "left", to: "right" };
  }
  return dy >= 0
    ? { from: "bottom", to: "top" }
    : { from: "top", to: "bottom" };
}
