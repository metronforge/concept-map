import type { AttemptCounter } from "../problem.js";
import type { LayoutGraph, LayoutPoint, LayoutResult } from "../types.js";
import { besideRoute } from "../geometry.js";
import { channelInput } from "./channel-input.js";
import { routeChannel } from "./channel.js";
import type { Obstacle, Obstacles } from "./channel-grid.js";

export interface ChannelGeometry {
  obstacles?: Obstacles;
  overhangs?: readonly Obstacle[];
}

export type ChannelProblem = Parameters<typeof routeChannel>[0] & {
  viewBox: LayoutPoint;
};
export type ChannelPath = { id: string; points: number[][] };
export type Paths = { id: string; points?: number[][] }[];

export const channelPaths = (problem: ChannelProblem) =>
  routeChannel(problem, { stopOnFailure: true });

export interface ChannelGraph extends LayoutGraph, AttemptCounter {
  tracks?: (
    problem: ChannelProblem,
    assemble: (routes: Paths) => LayoutResult | null,
  ) => LayoutResult | null;
  geometry?: (nodes: LayoutResult["nodes"]) => ChannelGeometry;
}

/** Propose routes for the supplied arrows; callers independently inspect them. */
export function routeLayout(
  graph: Pick<ChannelGraph, "edges" | "attempt" | "tracks" | "geometry">,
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
  graph: Pick<ChannelGraph, "edges" | "attempt" | "tracks" | "geometry">,
  original: LayoutResult,
  nodes: LayoutResult["nodes"],
  viewBox: LayoutPoint,
  input: NonNullable<ReturnType<typeof channelInput>>,
): LayoutResult | null {
  graph.attempt?.();
  const obstacles = graph.geometry?.(nodes).obstacles;
  const problem = { ...input, viewBox, obstacles };
  const assemble = (routes: Paths) =>
    withLabels(graph, original, nodes, routes);
  return graph.tracks && obstacles
    ? graph.tracks(problem, assemble)
    : assemble(channelPaths(problem));
}

function withLabels(
  graph: Pick<LayoutGraph, "edges">,
  original: LayoutResult,
  nodes: LayoutResult["nodes"],
  routes: Paths,
) {
  const edges = { ...original.edges };
  for (const edge of graph.edges) {
    const points = routes.find((route) => route.id === edge.id)?.points as
      LayoutPoint[] | undefined;
    if (!points) return null;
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
