import { lineGap } from "../stages/contacts.js";
import { segmentCircleGap } from "../stages/plane.js";
import type { Obstacle } from "./channel-grid.js";
import type { LayoutPoint, LayoutResult } from "../types.js";
import { boxSides } from "./channel-sides.js";
import { channelInput } from "./channel-input.js";
import { routeChannelLayout, type ChannelGraph } from "./channel-layout.js";

/** Preserve the engine paths of arrows unaffected by placement. */
export function routeMoved(
  graph: ChannelGraph,
  original: LayoutResult,
  nodes: LayoutResult["nodes"],
  viewBox: LayoutPoint,
  pins: ReadonlySet<string> = new Set(),
  perpendicular = false,
  order?: (
    edges: NonNullable<ReturnType<typeof channelInput>>["edges"],
  ) => void,
): LayoutResult | null {
  const moved = (id: string) =>
    nodes[id].some((value, axis) => value !== original.nodes[id][axis]);
  const movedShapes = graph
    .geometry?.(nodes)
    .overhangs?.filter(({ id }) => moved(id));
  const edges = graph.edges.filter(
    (edge) =>
      moved(edge.from) ||
      moved(edge.to) ||
      movedShapes?.some((shape) =>
        blocksPath(original.edges[edge.id]?.points, shape),
      ),
  );
  if (!edges.length) return { ...original, nodes };
  const sides = Object.fromEntries(
    edges
      .filter(({ from, to }) => pins.has(from) && pins.has(to))
      .map(({ id, from, to }) => [
        id,
        boxSides(nodes[from], nodes[to], perpendicular, true),
      ]),
  );
  const movedGraph = { ...graph, edges };
  const input = channelInput(movedGraph, original, nodes, sides);
  if (!input) return null;
  order?.(input.edges);
  return routeChannelLayout(movedGraph, original, nodes, viewBox, input);
}

// Moving a third node can obstruct a path with two fixed ports.
function blocksPath(
  points: LayoutPoint[] | undefined,
  { box, circle }: Obstacle,
) {
  if (!points) return false;
  return circle
    ? points.some(
        (b, i) => i > 0 && segmentCircleGap(points[i - 1], b, circle) < 0,
      )
    : lineGap({ lines: [points], error: 0 }, box) <= 0;
}
