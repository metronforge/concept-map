import {
  distance,
  outline,
  shape,
  rim,
  type Outline,
} from "../schema/outline.js";
import type { SourceMap } from "../schema.js";
import type { LayoutBox, LayoutPoint as Point, LayoutResult } from "./types.js";

const minimum = Math.sin(Math.PI / 12);
const epsilon = 1e-10;

/** Inward component along the active side or corner normal. Use the
 * approaching side at a vertex where the normal is not unique. */
function incidence(o: Outline, [x, y]: Point, dx: number, dy: number) {
  const u = x - o.cx,
    v = y - o.cy;
  const sx = Math.sign(u) || -Math.sign(dx);
  const sy = Math.sign(v) || -Math.sign(dy);
  if (o.diamond) return -(sx * o.b * dx + sy * o.a * dy) / Math.hypot(o.a, o.b);
  const a = Math.abs(u) - o.a + o.r,
    b = Math.abs(v) - o.b + o.r;
  const nx = sx * Math.max(0, a),
    ny = sy * Math.max(0, b);
  if (nx || ny) return -(nx * dx + ny * dy) / Math.hypot(nx, ny);
  return a > b ? -sx * dx : -sy * dy;
}

/** On an inward ray the convex gap decreases at the sine of the incidence
 * angle. Its tangent reaches zero no later than the first intersection.
 * Once too shallow, the ray cannot become steeper on the way in. */
function intersect(o: Outline, p: Point, dx: number, dy: number) {
  const at = (t: number): Point => [p[0] + t * dx, p[1] + t * dy];
  let t = 0;
  for (let i = 0; i < 32; i++) {
    const point = at(t);
    const gap = distance(o, point);
    const slope = incidence(o, point, dx, dy);
    if (slope < minimum || gap < -epsilon) return;
    if (gap <= epsilon) return point;
    t += gap / slope;
  }
}

/** A side's parallel rays sweep the visible contour in order. The normals
 * turn monotonically, so the acceptable rays form an interval. Bracket
 * that interval with the most head-on ray, clamped to the allowed slide. */
function bracket(o: Outline, p: Point, axis: 0 | 1, dx: number, dy: number) {
  // Local coordinates along and across the port side.
  const [along, across, a, b, u, v] =
    axis === 0
      ? [dx, dy, o.a, o.b, p[0] - o.cx, p[1] - o.cy]
      : [dy, dx, o.b, o.a, p[1] - o.cy, p[0] - o.cx];
  if (!u || v * across >= 0) return 0;
  // Support point facing the incoming direction.
  const top = Math.abs(across) * b >= Math.abs(along) * a;
  const x = o.diamond
    ? top
      ? 0
      : -Math.sign(along) * a
    : -Math.sign(along) * (a - o.r) - along * o.r;
  const y = o.diamond
    ? top
      ? -Math.sign(across) * b
      : 0
    : -Math.sign(across) * (b - o.r) - across * o.r;
  return Math.min(1, 1 - (x + ((v - y) * along) / across) / u);
}

/** Keep a bend at the shifted port and the final segment parallel to
 * the approach. At a corner use the side the segment enters most directly. */
function slide(o: Outline, p: Point, dx: number, dy: number) {
  const { cx, cy, a, b } = o;
  const x = Math.abs(Math.abs(p[0] - cx) - a),
    y = Math.abs(Math.abs(p[1] - cy) - b);
  const side = (x === y ? Math.abs(dx) > Math.abs(dy) : x < y) ? 1 : 0;
  const mid = side ? cy : cx;
  const tryAt = (t: number) => {
    const bend: Point = [...p];
    bend[side] += (mid - p[side]) * t;
    const q = intersect(o, bend, dx, dy);
    if (q)
      return Math.hypot(q[0] - bend[0], q[1] - bend[1]) < epsilon
        ? [bend]
        : [q, bend];
  };
  let hi = bracket(o, p, side, dx, dy),
    lo = 0;
  if (hi <= 0) return;
  let best = tryAt(hi);
  if (!best) return;
  for (let k = 0; k < 40; k++) {
    const t = (lo + hi) / 2;
    const hit = tryAt(t);
    if (hit) {
      best = hit;
      hi = t;
    } else lo = t;
  }
  return best;
}

function endPoints(s: string, box: LayoutBox, p: Point, previous: Point) {
  const o = outline(s, box);
  const length = Math.hypot(p[0] - previous[0], p[1] - previous[1]);
  if (length > epsilon) {
    const dx = (p[0] - previous[0]) / length,
      dy = (p[1] - previous[1]) / length;
    const hit = intersect(o, p, dx, dy);
    if (hit) return [hit];
    const moved = slide(o, p, dx, dy);
    if (moved) return moved;
  }
  const q = rim(s, box, p, true);
  return Math.hypot(p[0] - q[0], p[1] - q[1]) > epsilon ? [q, p] : [p];
}

export function attachOutline(
  map: SourceMap,
  result: LayoutResult,
  id: string,
) {
  const edge = map.edges[id];
  const route = result.edges[id];
  const points = route.points.slice();
  for (const end of ["from", "to"] as const) {
    const node = edge[end];
    const s = shape(map, map.nodes[node]);
    if (!s) continue;
    const line = end === "from" ? route.points : route.points.slice().reverse();
    const first = line[0];
    const i = line.findIndex(([x, y]) => x !== first[0] || y !== first[1]);
    if (i < 0) continue;
    const replacement = endPoints(s, result.nodes[node], first, line[i]);
    if (end === "from") points.splice(0, i, ...replacement);
    else points.splice(points.length - i, i, ...replacement.reverse());
  }
  return { ...route, points };
}

export function attachOutlines(map: SourceMap, result: LayoutResult) {
  const edges = { ...result.edges };
  for (const id of Object.keys(map.edges))
    edges[id] = attachOutline(map, result, id);
  return { ...result, edges };
}
