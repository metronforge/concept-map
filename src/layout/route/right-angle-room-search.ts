import { roomTracks, type RoomEdge } from "./right-angle-room-tracks.js";
import type { Constraint } from "../problem.js";
import type { LayoutBox, LayoutPoint, LayoutResult } from "../types.js";
import { channelInput } from "./channel-input.js";
import type { ChannelGraph, ChannelProblem } from "./channel-layout.js";
import { channelGrid, type Obstacle } from "./channel-grid.js";
import { shortestChannel } from "./channel-search.js";
import { sidesFor, type RoomPolicy } from "./right-angle-room-ports.js";

type Plans = Pick<ChannelGraph, "edges" | "attempt" | "geometry">;
type Terminal = ChannelProblem["edges"][number]["from"];
const directions: Record<Terminal["sides"][number], LayoutPoint> = {
  left: [-1, 0],
  right: [1, 0],
  top: [0, -1],
  bottom: [0, 1],
};

function surround([x, y, w, h]: LayoutBox, margin: number): LayoutBox {
  return [x - margin, y - margin, w + 2 * margin, h + 2 * margin];
}

function outside(
  terminal: Terminal,
  box: LayoutBox,
  scale: number,
  shift: number,
) {
  const side = terminal.sides[0];
  const [dx, dy] = directions[side];
  const tangent = dx ? 1 : 0;
  const at = [...terminal.point] as LayoutPoint;
  const centre = box[tangent] + box[tangent + 2] / 2;
  const range = Math.max(0, box[tangent + 2] / 2 - 6 * scale);
  at[tangent] =
    centre + Math.max(-range, Math.min(range, at[tangent] + shift - centre));
  // The grid compares its terminal against this same occupied rectangle.
  // Reuse its boundary calculation instead of adding a separate offset to at.
  const border = surround(box, 8 * scale);
  const normal = 1 - tangent;
  const point = [...at] as LayoutPoint;
  point[normal] = border[normal] + (dx + dy > 0 ? border[normal + 2] : 0);
  at[normal] = box[normal] + (dx + dy > 0 ? box[normal + 2] : 0);
  return { at, terminal: { ...terminal, sides: [side], point } };
}

function borderWalls([w, h]: LayoutPoint, scale: number): Obstacle[] {
  const pad = 4 * scale;
  const boxes: LayoutBox[] = [
    [0, 0, w, pad],
    [0, h - pad, w, pad],
    [0, 0, pad, h],
    [w - pad, 0, pad, h],
  ];
  return boxes.map((box, i) => ({ id: "border:" + i, box }));
}

export function routeWithRoom(
  graph: Plans,
  input: LayoutResult,
  viewBox: LayoutPoint,
  scale: number,
  constraints: Constraint[],
  readingAxis: number,
  [policy, reserve, reverse]: RoomPolicy,
  visit: () => boolean,
): LayoutResult | null {
  const sides =
    policy === "engine"
      ? undefined
      : sidesFor(graph, input, constraints, policy, readingAxis);
  const problem = channelInput(graph, input, input.nodes, sides);
  if (!problem) return null;
  const nodes = problem.nodes.map(({ id, box }) => ({
    id,
    box: surround(box, 8 * scale),
  }));
  const extras = graph.geometry?.(input.nodes).obstacles;
  const borders = borderWalls(viewBox, scale);
  return proposePaths(
    graph,
    input,
    viewBox,
    scale,
    problem,
    nodes,
    (edge) => [
      ...nodes,
      ...(extras?.(edge) ?? []).filter(({ circle }) => circle),
      ...borders,
    ],
    { reserve, visit, reverse },
  );
}

function proposePaths(
  graph: Plans,
  input: LayoutResult,
  viewBox: LayoutPoint,
  scale: number,
  problem: NonNullable<ReturnType<typeof channelInput>>,
  nodes: Obstacle[],
  obstacles: (edge: RoomEdge) => Obstacle[],
  {
    reserve,
    visit,
    reverse,
  }: { reserve: number; visit: () => boolean; reverse?: boolean },
): LayoutResult | null {
  const tracks = roomTracks(problem.edges, scale, reserve);
  const edges: LayoutResult["edges"] = {};
  const ordered = reverse ? [...problem.edges].reverse() : problem.edges;
  for (const edge of ordered) {
    const ports = offsetPorts(edge, input.nodes, tracks, scale);
    graph.attempt?.();
    const ends = { from: ports.from.terminal, to: ports.to.terminal };
    const walls = [...obstacles(edge), ...tracks.blocking(edge)];
    const route = (grid: Obstacle[]) =>
      visit() &&
      shortestChannel(channelGrid(grid, ends, viewBox, walls), ends, visit);
    const points = route(nodes) || route(walls);
    if (!points) return null;
    const path = compact([
      ports.from.at,
      ...(points as LayoutPoint[]),
      ports.to.at,
    ]);
    edges[edge.id] = { points: path };
    tracks.add(edge, path);
  }
  return { ...input, edges };
}

function offsetPorts(
  edge: RoomEdge,
  nodes: LayoutResult["nodes"],
  tracks: ReturnType<typeof roomTracks>,
  scale: number,
) {
  return {
    from: outside(
      edge.from,
      nodes[edge.from.id],
      scale,
      tracks.offset(edge, "from", nodes),
    ),
    to: outside(
      edge.to,
      nodes[edge.to.id],
      scale,
      tracks.offset(edge, "to", nodes),
    ),
  };
}

function compact(points: LayoutPoint[]): LayoutPoint[] {
  const result: LayoutPoint[] = [];
  for (const point of points) {
    const a = result.at(-2),
      b = result.at(-1);
    if (
      a &&
      b &&
      [0, 1].some(
        (i) =>
          a[i] === b[i] &&
          b[i] === point[i] &&
          (b[1 - i] - a[1 - i]) * (point[1 - i] - b[1 - i]) > 0,
      )
    )
      result.pop();
    result.push(point);
  }
  return result;
}
