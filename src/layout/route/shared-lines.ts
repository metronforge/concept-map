import { lineEpsilon as epsilon } from "../stages/orthogonal.js";
import { polylines } from "../stages/paths.js";
import type { Vec } from "../stages/plane.js";
import type { ResolvedMap } from "../../schema.js";

type Ends = [string, Vec | undefined][];
type Segment = [Vec, Vec];
type Interval = [number, number];
type Edge = Pick<ResolvedMap["edges"][string], "from" | "to" | "path">;
type Line = { unit: Vec; normal: number; intervals: Interval[] };
type Arrow = { lines: Vec[][]; segments: Segment[]; ends: Ends };

const stub = 16;
const near = (a: number, b: number) => Math.abs(a - b) <= epsilon;
const difference = ([x, y]: Vec, [a, b]: Vec): Vec => [x - a, y - b];
const dot = ([x, y]: Vec, [a, b]: Vec) => x * a + y * b;
const cross = ([x, y]: Vec, [a, b]: Vec) => x * b - y * a;

// Keep changes of direction, including backtracking, but ignore subdivisions.
function corners(line: Vec[]) {
  const points: Vec[] = [];
  for (const point of line) {
    const previous = points.at(-1);
    if (previous && Math.hypot(...difference(point, previous)) <= epsilon)
      continue;
    if (previous && points.length > 1) {
      const incoming = difference(previous, points[points.length - 2]);
      const outgoing = difference(point, previous);
      if (
        near(cross(incoming, outgoing) / Math.hypot(...incoming), 0) &&
        dot(incoming, outgoing) > 0
      )
        points.pop();
    }
    points.push(point);
  }
  return points;
}

function arrow(edge: Edge): Arrow {
  const lines = polylines(edge.path, true).map(corners);
  const segments = lines.flatMap((line) =>
    line.slice(1).map((b, i): Segment => [line[i], b]),
  );
  return {
    lines,
    segments,
    ends: [
      [edge.from, lines[0]?.[0]],
      [edge.to, lines.at(-1)?.at(-1)],
    ],
  };
}

function sharedEnds(a: Arrow, b: Arrow) {
  return a.ends.flatMap(([id, point]) =>
    point &&
    b.ends.some(
      ([other, end]) =>
        id === other && end && Math.hypot(...difference(point, end)) <= epsilon,
    )
      ? [point]
      : [],
  );
}

function supportingLine([a, b]: Segment): Line {
  let vector = difference(b, a);
  if (vector[0] < 0 || (vector[0] === 0 && vector[1] < 0))
    vector = [-vector[0], -vector[1]];
  const length = Math.hypot(...vector);
  const unit: Vec = [vector[0] / length, vector[1] / length];
  return { unit, normal: cross(unit, a), intervals: [] };
}

function coordinate(line: Line, point: Vec) {
  return near(cross(line.unit, point), line.normal)
    ? dot(line.unit, point)
    : undefined;
}

function commonInterval(
  line: Line,
  p: Segment,
  q: Segment,
): Interval | undefined {
  const [a, b, c, d] = [...p, ...q].map((point) => coordinate(line, point));
  if (a === undefined || b === undefined || c === undefined || d === undefined)
    return;
  const low = Math.max(Math.min(a, b), Math.min(c, d));
  const high = Math.min(Math.max(a, b), Math.max(c, d));
  return high > low + epsilon ? [low, high] : undefined;
}

function sharedLines(a: Arrow, b: Arrow) {
  const lines: Line[] = [];
  for (const p of a.segments) {
    const line =
      lines.find((candidate) =>
        p.every((point) => coordinate(candidate, point) !== undefined),
      ) ?? supportingLine(p);
    for (const q of b.segments) {
      const interval = commonInterval(line, p, q);
      if (interval) line.intervals.push(interval);
    }
    if (line.intervals.length && !lines.includes(line)) lines.push(line);
  }
  return lines;
}

function union(intervals: Interval[]) {
  const result: Interval[] = [];
  for (const [low, high] of intervals.sort(([a], [b]) => a - b)) {
    const last = result.at(-1);
    if (last && low <= last[1] + epsilon) last[1] = Math.max(last[1], high);
    else result.push([low, high]);
  }
  return result;
}

function withoutStubs([low, high]: Interval, ends: (number | undefined)[]) {
  const nearLow = ends.some(
    (position) => position !== undefined && near(position, low),
  );
  const nearHigh = ends.some(
    (position) => position !== undefined && near(position, high),
  );
  return Math.max(0, high - low - stub * (Number(nearLow) + Number(nearHigh)));
}

function overlays(a: Arrow, b: Arrow) {
  const ends = sharedEnds(a, b);
  let length = 0;
  for (const line of sharedLines(a, b)) {
    const terminalPositions = ends.map((point) => coordinate(line, point));
    for (const interval of union(line.intervals))
      length += withoutStubs(interval, terminalPositions);
  }
  return length;
}

/** Curved paths use the same chord sampling as the drawing checker. */
export function routeLineScores(edges: Readonly<Record<string, Edge>>) {
  const arrows = Object.entries(edges).map(([id, edge]) => ({
    id,
    ...arrow(edge),
  }));
  let slanted = 0;
  let bends = 0;
  const shared: { a: string; b: string; length: number }[] = [];
  for (let i = 0; i < arrows.length; i++) {
    const current = arrows[i];
    slanted += current.segments.filter(
      ([a, b]) => !near(a[0], b[0]) && !near(a[1], b[1]),
    ).length;
    bends += current.lines.reduce(
      (sum, line) => sum + Math.max(0, line.length - 2),
      0,
    );
    for (let j = 0; j < i; j++) {
      const other = arrows[j];
      const length = overlays(current, other);
      if (length > 0) shared.push({ a: current.id, b: other.id, length });
    }
  }
  return { slanted, bends, shared };
}
