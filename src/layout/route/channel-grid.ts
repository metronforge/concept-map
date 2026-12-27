import { segmentCircleGap, type Circle } from "../stages/plane.js";

type Point = [number, number];
type Side = "right" | "bottom" | "left" | "top";
type Terminal = {
  id: string;
  kind: "node" | "frame";
  point: Point;
  sides: readonly Side[];
};
export type Obstacle = {
  id: string;
  box: [number, number, number, number];
  circle?: Circle;
  /** A reserved track only blocks links in its own direction. */
  along?: 0 | 1;
};
type Connection = { from: Terminal; to: Terminal };
/** Shared corridors see every extent. A single path keeps its two ports. */
export type Obstacles = (edge?: {
  from: { id: string };
  to: { id: string };
}) => readonly Obstacle[];
const directions: Side[] = ["right", "bottom", "left", "top"];
const same = (a: readonly number[], b: readonly number[]) =>
  a.every((v, i) => v === b[i]);

export function boundaries(nodes: readonly Obstacle[], dimension: number) {
  return nodes.flatMap(({ box }) => [
    box[dimension],
    box[dimension] + box[dimension + 2],
  ]);
}

function axis(
  nodes: readonly Obstacle[],
  ends: Terminal[],
  dimension: number,
  limit?: number,
) {
  const bounds = boundaries(nodes, dimension);
  const ports = ends.map((t) => t.point[dimension]);
  bounds.push(...ports);
  const sorted = [...new Set(bounds)].sort((a, b) => a - b);
  const channels = sorted.slice(1).map((n, i) => (n + sorted[i]) / 2);
  const low = sorted[0] - 16,
    high = sorted.at(-1)! + 16;
  return [
    ...new Set([
      limit !== undefined && low < 0 ? sorted[0] / 2 : low,
      limit !== undefined && high > limit ? (sorted.at(-1)! + limit) / 2 : high,
      ...channels,
      ...ports,
    ]),
  ]
    .filter((n) => limit === undefined || (n >= 0 && n <= limit))
    .sort((a, b) => a - b);
}

/** The obstacle already meets the line of this link; see alongLines. */
function blocked(
  a: Point,
  b: Point,
  along: number,
  { id, box, circle }: Obstacle,
  ends: Terminal[],
) {
  const lo = Math.max(Math.min(a[along], b[along]), box[along]);
  const hi = Math.min(
    Math.max(a[along], b[along]),
    box[along] + box[along + 2],
  );
  if (lo > hi) return false;
  if (circle) return segmentCircleGap(a, b, circle) < 0;
  if (lo < hi) return true;
  const point = [...a];
  point[along] = lo;
  return !ends.some(
    (t) =>
      t.kind === "node" &&
      t.id === id &&
      same(t.point, point) &&
      (same(point, a) || same(point, b)),
  );
}

/** Channel midlines plus terminal projections; frame interiors are not obstacles. */
export function channelGrid(
  nodes: readonly Obstacle[],
  connection: Connection,
  viewBox?: Point,
  obstacles = nodes,
) {
  const ends = [connection.from, connection.to];
  const xs = axis(nodes, ends, 0, viewBox?.[0]),
    ys = axis(nodes, ends, 1, viewBox?.[1]);
  const nearby = alongLines(obstacles);
  const points: Point[] = ys.flatMap((y) => xs.map((x): Point => [x, y]));
  const links: ReturnType<typeof neighbours>[] = [];
  const index = (point: Point) =>
    xs.includes(point[0]) && ys.includes(point[1])
      ? ys.indexOf(point[1]) * xs.length + xs.indexOf(point[0])
      : -1;
  return {
    points,
    start: index(ends[0].point),
    goal: index(ends[1].point),
    neighbours: (at: number) =>
      (links[at] ??= neighbours(at, xs.length, points, nearby, ends)),
  };
}

function alongLines(nodes: readonly Obstacle[]) {
  const caches = [new Map<number, Obstacle[]>(), new Map<number, Obstacle[]>()];
  return (axis: number, value: number) => {
    const cache = caches[axis];
    let found = cache.get(value);
    if (!found) {
      found = nodes.filter(
        ({ box, along }) =>
          along !== axis &&
          box[axis] <= value &&
          value <= box[axis] + box[axis + 2],
      );
      cache.set(value, found);
    }
    return found;
  };
}

function neighbours(
  at: number,
  width: number,
  points: Point[],
  nearby: ReturnType<typeof alongLines>,
  ends: Terminal[],
) {
  const x = at % width;
  const a = points[at];
  const links = [];
  for (let direction = 0; direction < 4; direction++) {
    const along = direction % 2;
    const back = direction > 1;
    if (!along && (back ? !x : x + 1 === width)) continue;
    const next = at + (along ? width : 1) * (back ? -1 : 1);
    const b = points[next];
    if (
      !b ||
      nearby(1 - along, a[1 - along]).some((shape) =>
        blocked(a, b, along, shape, ends),
      )
    )
      continue;
    const length = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
    links.push({ next, direction, length });
  }
  return links;
}

export function permits(terminal: Terminal, direction: number) {
  return terminal.sides.includes(directions[direction]);
}
