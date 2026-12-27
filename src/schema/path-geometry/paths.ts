import { bezierTimes } from "./bezier-extrema.js";
import { arcChords, arcPoints } from "./arcs.js";
import { flattenBezier } from "./flatten.js";
import { parsePath } from "../path-syntax.js";
import type { Vec } from "./point.js";

const CURVE_STEPS = 16;
const same = (a: Vec, b: Vec) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-7;
const mirror = (control: Vec, about: Vec): Vec => [
  2 * about[0] - control[0],
  2 * about[1] - control[1],
];

interface Pen {
  exact: boolean;
  extrema: boolean;
  /** Chords within a proven bound, whose largest value is kept in `error`. */
  bounded: boolean;
  error: number;
  lines: Vec[][];
  line: Vec[];
  point: Vec;
  start: Vec;
  /** Last control point, for the smooth commands S and T. */
  control?: Vec;
  previous: string;
}

function push(pen: Pen, p: Vec) {
  const last = pen.line.at(-1);
  if (
    !last ||
    (pen.exact ? last[0] !== p[0] || last[1] !== p[1] : !same(last, p))
  )
    pen.line.push(p);
}

/** Chords within the flatness bound instead of fixed samples. */
function bounded(pen: Pen, points: Vec[]) {
  const flat = flattenBezier(points);
  pen.error = Math.max(pen.error, flat.error);
  flat.points.forEach((p) => push(pen, p));
}

function cubic(pen: Pen, c1: Vec, c2: Vec, end: Vec) {
  const a = pen.point;
  if (pen.bounded) bounded(pen, [a, c1, c2, end]);
  else
    for (const t of curveTimes(pen, [a, c1, c2, end])) {
      const u = 1 - t;
      const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      push(pen, [
        w[0] * a[0] + w[1] * c1[0] + w[2] * c2[0] + w[3] * end[0],
        w[0] * a[1] + w[1] * c1[1] + w[2] * c2[1] + w[3] * end[1],
      ]);
    }
  pen.control = c2;
  pen.point = end;
}

function quadratic(pen: Pen, c: Vec, end: Vec) {
  const a = pen.point;
  if (pen.bounded) bounded(pen, [a, c, end]);
  else
    for (const t of curveTimes(pen, [a, c, end])) {
      const u = 1 - t;
      push(pen, [
        u * u * a[0] + 2 * u * t * c[0] + t * t * end[0],
        u * u * a[1] + 2 * u * t * c[1] + t * t * end[1],
      ]);
    }
  pen.control = c;
  pen.point = end;
}

function curveTimes(pen: Pen, points: Vec[]): number[] {
  return pen.extrema
    ? bezierTimes(points)
    : Array.from({ length: CURVE_STEPS }, (_, i) => (i + 1) / CURVE_STEPS);
}

/** Apply one command with its numbers; `at` resolves relative coordinates. */
function draw(pen: Pen, lower: string, v: number[], rel: boolean) {
  const at = (x: number, y: number): Vec =>
    rel ? [pen.point[0] + x, pen.point[1] + y] : [x, y];
  const smooth = (kinds: string) =>
    pen.control && kinds.includes(pen.previous)
      ? mirror(pen.control, pen.point)
      : pen.point;
  if (lower === "a") {
    const end = at(v[5], v[6]);
    if (pen.bounded) {
      const flat = arcChords(pen.point, end, v);
      pen.error = Math.max(pen.error, flat.error);
      flat.points.forEach((point) => push(pen, point));
    } else
      arcPoints(pen.point, end, v, pen.extrema).forEach((point) =>
        push(pen, point),
      );
    pen.point = end;
    pen.control = undefined;
  } else if (lower === "c")
    cubic(pen, at(v[0], v[1]), at(v[2], v[3]), at(v[4], v[5]));
  else if (lower === "s")
    cubic(pen, smooth("cs"), at(v[0], v[1]), at(v[2], v[3]));
  else if (lower === "q") quadratic(pen, at(v[0], v[1]), at(v[2], v[3]));
  else if (lower === "t") quadratic(pen, smooth("qt"), at(v[0], v[1]));
  else {
    if (lower === "l") pen.point = at(v[0], v[1]);
    else if (lower === "h")
      pen.point = [v[0] + (rel ? pen.point[0] : 0), pen.point[1]];
    else pen.point = [pen.point[0], v[0] + (rel ? pen.point[1] : 0)];
    push(pen, pen.point);
    pen.control = undefined;
  }
  pen.previous = lower;
}

function move(pen: Pen, to: Vec) {
  if (pen.line.length > 1) pen.lines.push(pen.line);
  pen.line = [];
  pen.point = pen.start = to;
  push(pen, to);
  pen.control = undefined;
  pen.previous = "m";
}

function close(pen: Pen) {
  push(pen, pen.start);
  pen.point = pen.start;
  pen.control = undefined;
  pen.previous = "z";
}

const newPen = (exact: boolean, extrema: boolean, bounded = false): Pen => ({
  exact,
  extrema,
  bounded,
  error: 0,
  lines: [],
  line: [],
  point: [0, 0],
  start: [0, 0],
  previous: "",
});
/**
 * An SVG path as polylines, one per subpath. Curves and arcs use 16 chords each.
 * Exact vertices retain tiny segments when judging attachment to a box.
 * Include curve and arc extrema only for viewport bounds; collision sampling stays fixed.
 */
export function polylines(
  path: string,
  exact = false,
  extrema = false,
): Vec[][] {
  return trace(path, newPen(exact, extrema)).lines;
}

/** An SVG path as chords for checks: no point of the path is further than
 * `error` from them, so a gap measured on them less `error` never exceeds the
 * true gap. */
export function boundedPolylines(
  path: string,
  exact = false,
): {
  lines: Vec[][];
  error: number;
} {
  const pen = trace(path, newPen(exact, false, true));
  return { lines: pen.lines, error: pen.error };
}

function trace(path: string, pen: Pen): Pen {
  for (const { command, values: v } of parsePath(path)) {
    const lower = command.toLowerCase();
    const rel = command === lower;
    if (lower === "z") close(pen);
    else if (lower === "m")
      move(
        pen,
        rel ? [pen.point[0] + v[0], pen.point[1] + v[1]] : [v[0], v[1]],
      );
    else draw(pen, lower, v, rel);
  }
  if (pen.line.length > 1) pen.lines.push(pen.line);
  if (pen.lines.some((line) => line.some((p) => !p.every(Number.isFinite))))
    throw new Error(`SVG path coordinates are not finite: ${path}`);
  return pen;
}
