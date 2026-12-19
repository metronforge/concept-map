import type { AttemptCounter } from "../problem.js";
import type { LayoutGraph, LayoutPoint, LayoutResult } from "../types.js";
import { besideRoute } from "../geometry.js";
import { channelInput } from "./channel-input.js";
import { routeChannel } from "./channel.js";

/** Propose routes for the supplied arrows; callers independently inspect them. */
export function routeLayout(
  graph: LayoutGraph & AttemptCounter,
  original: LayoutResult,
  nodes: LayoutResult["nodes"],
  viewBox: LayoutPoint,
  sides?: Parameters<typeof channelInput>[3],
): LayoutResult | null {
  const input = channelInput(graph, original, nodes, sides);
  if (!input) return null;
  return routeChannelLayout(graph, original, nodes, viewBox, input);
}

/** Share channel routing and label assembly across port input policies. */
export function routeChannelLayout(
  graph: LayoutGraph & AttemptCounter,
  original: LayoutResult,
  nodes: LayoutResult["nodes"],
  viewBox: LayoutPoint,
  input: NonNullable<ReturnType<typeof channelInput>>,
): LayoutResult | null {
  graph.attempt?.();
  const routes = routeChannel({ ...input, viewBox }, { stopOnFailure: true });
  if (routes.some((route) => !route.points)) return null;
  const edges = { ...original.edges };
  for (const edge of graph.edges) {
    const points = routes.find((route) => route.id === edge.id)!
      .points as LayoutPoint[];
    edges[edge.id] = {
      points,
      ...(edge.label
        ? { label: besideRoute(points, edge.label.width, edge.label.height) }
        : {}),
    };
  }
  return { ...original, nodes, edges };
}

export function routeBounds(nodes: LayoutResult["nodes"]): [number, number] {
  const boxes = Object.values(nodes);
  return [0, 1].map(
    (axis) => Math.max(...boxes.map((box) => box[axis] + box[axis + 2])) + 20,
  ) as [number, number];
}
