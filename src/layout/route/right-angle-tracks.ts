import type { SourceMap } from "../../schema.js";
import type { Measurer } from "../ports.js";
import type { DrawingOptions } from "../work.js";
import type { LayoutGraph } from "../types.js";
import { deriveIntent } from "../intent.js";
import { drawingSize } from "../width.js";
import { rightAngleObstacles } from "./right-angle-obstacles.js";
import type { LayoutEdge, LayoutPoint } from "../types.js";
import { stepExtent } from "../node-attachments.js";
import type { Obstacle } from "./channel-grid.js";
import { channelPort } from "./channel-port.js";
import {
  channelPaths,
  type ChannelProblem,
  type Paths,
} from "./channel-layout.js";

export const trackGap = 12;
type Edge = ChannelProblem["edges"][number];
type Terminal = Edge["from"];

export function parallelGroups(edges: readonly LayoutEdge[]) {
  const groups = new Map<string, string[]>();
  for (const { id, from, to } of edges) {
    if (from === to) continue;
    const key = JSON.stringify([from, to].sort());
    const group = groups.get(key);
    if (group) group.push(id);
    else groups.set(key, [id]);
  }
  return [...groups.values()].filter((group) => group.length > 1);
}

/** Give the first arrow the centre track and reserve its space for the next. */
export function separateTracks(
  problem: ChannelProblem,
  parallel: readonly string[][],
  priority: readonly string[],
  size: number,
  attempt: (() => void) | undefined,
): Paths {
  const shared = new Set(parallel.flat());
  const routes: Paths = channelPaths({
    ...problem,
    edges: problem.edges.filter(({ id }) => !shared.has(id)),
  });
  if (routes.some((route) => !route.points)) return [];
  for (const ids of parallel) {
    const order = [...new Set([...priority, ...ids])].filter((id) =>
      ids.includes(id),
    );
    const grouped = problem.edges.filter(({ id }) => ids.includes(id));
    const separate = groupTracks(problem, grouped, order, size, attempt);
    if (!separate.length) return [];
    routes.push(...separate);
  }
  return routes;
}

function groupTracks(
  problem: ChannelProblem,
  group: Edge[],
  order: string[],
  size: number,
  attempt: (() => void) | undefined,
): Paths {
  const pitch = Math.max(trackGap, 2 * stepExtent(size));
  const reserved: Obstacle[] = [];
  const routes: Paths = [];
  for (const [index, id] of order.entries()) {
    const original = group.find((edge) => edge.id === id)!;
    const offset = Math.ceil(index / 2) * (index % 2 ? pitch : -pitch);
    const from = trackPort(problem, original.from, offset);
    const to = trackPort(problem, original.to, offset);
    if (!from || !to) return [];
    const edge = { id, from, to };
    attempt?.();
    const [route] = channelPaths({
      ...problem,
      edges: [edge],
      obstacles: (current) => [
        ...(problem.obstacles?.(current) ?? problem.nodes),
        ...reserved,
      ],
    });
    if (!route?.points) return [];
    routes.push(route);
    reserved.push(...corridors(id, route.points));
  }
  return routes;
}

function trackPort(
  problem: ChannelProblem,
  original: Terminal,
  offset: number,
) {
  const node = problem.nodes.find(({ id }) => id === original.id);
  if (!node || original.kind !== "node") return;
  const side = original.sides[0];
  const port = channelPort(original.id, node.box, side);
  const along = side === "top" || side === "bottom" ? 0 : 1;
  const point: LayoutPoint = [...port.point];
  point[along] += offset;
  if (
    point[along] <= node.box[along] ||
    point[along] >= node.box[along] + node.box[along + 2]
  )
    return;
  return { ...port, point };
}

function corridors(edge: string, points: number[][]): Obstacle[] {
  const gap = trackGap;
  return points.slice(1).map(([x, y], i) => {
    const [a, b] = points[i];
    return {
      id: `track:${edge}:${i}`,
      box: [
        Math.min(a, x) - gap,
        Math.min(b, y) - gap,
        Math.abs(a - x) + 2 * gap,
        Math.abs(b - y) + 2 * gap,
      ],
    };
  });
}

export function rightAngledGraph(
  graph: Pick<LayoutGraph, "edges">,
  source: SourceMap,
  measure: Measurer,
  work: DrawingOptions,
) {
  const ordinary = {
    edges: graph.edges.map(({ id, from, to }) => ({ id, from, to })),
    attempt: work.attempt,
    geometry: rightAngleObstacles(source, drawingSize(measure)),
  };
  const parallel = parallelGroups(graph.edges);
  if (!parallel.length) return ordinary;
  const main =
    work.intent === false
      ? undefined
      : deriveIntent(source).find((hint) => hint.kind === "mainPath");
  const tracks: NonNullable<
    import("./channel-layout.js").ChannelGraph["tracks"]
  > = (problem, assemble) =>
    assemble(
      separateTracks(
        problem,
        parallel,
        main?.edges ?? [],
        drawingSize(measure),
        work.attempt,
      ),
    );
  return { ...ordinary, tracks };
}
