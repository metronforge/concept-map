import { polylinePath } from "../geometry.js";
import { crossings } from "../stages/plane.js";
import type { LayoutPoint, LayoutResult } from "../types.js";
import { channelInput } from "./channel-input.js";
import type { Obstacle } from "./channel-grid.js";
import {
  channelPaths,
  type ChannelProblem,
  type routeLayout,
} from "./channel-layout.js";
import { routeLineScores } from "./shared-lines.js";
import { trackGap } from "./right-angle-tracks.js";

type Graph = Parameters<typeof routeLayout>[0];
type ChannelEdge = ChannelProblem["edges"][number];
type Conflict = [string, string];

// Bound a local repair independently of the number of arrows in the map.
const maxConflicts = 4;

export function repairRightAngles(
  graph: Graph,
  first: LayoutResult,
  viewBox: LayoutPoint,
) {
  const input = channelInput(graph, first, first.nodes);
  if (!input) return null;
  const obstacles = graph.geometry?.(first.nodes).obstacles;
  const problem = { ...input, viewBox, obstacles };
  let candidate = first;
  const repaired = new Set<string>();
  for (let pass = 0; pass < maxConflicts; pass++) {
    const conflicts = trackConflicts(graph, candidate);
    if (!conflicts.length) return candidate;
    if (conflicts.length > maxConflicts) return null;
    const edge = [...conflicts[0]].reverse().find((id) => !repaired.has(id));
    if (!edge) return null;
    repaired.add(edge);
    const selected = problem.edges.find(({ id }) => id === edge)!;
    candidate = rerouteOne(graph, problem, candidate, selected) ?? candidate;
  }
  return trackConflicts(graph, candidate).length ? null : candidate;
}

function trackConflicts(graph: Graph, drawing: LayoutResult): Conflict[] {
  const edges = graph.edges.map(({ id, from, to }) => ({
    id,
    from,
    to,
    path: polylinePath(drawing.edges[id].points),
  }));
  const shared = routeLineScores(
    Object.fromEntries(edges.map((e) => [e.id, e])),
  ).shared;
  const conflicts: Conflict[] = shared.map(({ a, b }) => [a, b]);
  for (const [i, a] of edges.entries()) {
    for (const b of edges.slice(i + 1))
      if (
        crossings(drawing.edges[a.id].points, drawing.edges[b.id].points).length
      )
        conflicts.push([a.id, b.id]);
  }
  return conflicts;
}

function rerouteOne(
  graph: Graph,
  problem: ChannelProblem,
  drawing: LayoutResult,
  edge: ChannelEdge,
) {
  const tracks = trackObstacles(problem, drawing, edge);
  const obstacles = (
    terminal?: Parameters<NonNullable<ChannelProblem["obstacles"]>>[0],
  ) => [...(problem.obstacles?.(terminal) ?? problem.nodes), ...tracks];
  const from = ports(problem, edge.from);
  const to = ports(problem, edge.to);
  for (const a of from)
    for (const b of to) {
      graph.attempt?.();
      const [route] = channelPaths({
        ...problem,
        obstacles,
        edges: [{ ...edge, from: a, to: b }],
      });
      if (route?.points) {
        const points = route.points.map(([x, y]): LayoutPoint => [x, y]);
        return {
          ...drawing,
          edges: { ...drawing.edges, [edge.id]: { points } },
        };
      }
    }
}

function ports(problem: ChannelProblem, terminal: ChannelEdge["from"]) {
  const box = problem.nodes.find(({ id }) => id === terminal.id)?.box;
  if (!box) return [terminal];
  const side = terminal.sides[0];
  const axis = side === "left" || side === "right" ? 1 : 0;
  const ports = [terminal];
  for (const offset of [trackGap, -trackGap]) {
    const point: LayoutPoint = [...terminal.point];
    point[axis] += offset;
    if (point[axis] > box[axis] && point[axis] < box[axis] + box[axis + 2])
      ports.push({ ...terminal, point, sides: [side] });
  }
  return ports;
}

function trackObstacles(
  problem: ChannelProblem,
  drawing: LayoutResult,
  edge: ChannelEdge,
): Obstacle[] {
  return problem.edges.flatMap((other) => {
    if (other.id === edge.id) return [];
    const gap = sameBoxes(edge, other) ? trackGap : 0;
    const { points } = drawing.edges[other.id];
    return points.slice(1).map(([x, y], i): Obstacle => {
      const [a, b] = points[i];
      return {
        id: `repair:${other.id}:${i}`,
        box: [
          Math.min(a, x) - gap,
          Math.min(b, y) - gap,
          Math.abs(a - x) + 2 * gap,
          Math.abs(b - y) + 2 * gap,
        ],
      };
    });
  });
}

function sameBoxes(a: ChannelEdge, b: ChannelEdge) {
  return (
    (a.from.id === b.from.id && a.to.id === b.to.id) ||
    (a.from.id === b.to.id && a.to.id === b.from.id)
  );
}
