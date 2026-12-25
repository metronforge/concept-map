import { viewport } from "../../schema/viewport.js";
import { stepExtent, stepBox } from "../node-attachments.js";
import type { LayoutBox, LayoutPoint as Point } from "../types.js";
import { boundedPolylines } from "./paths.js";
import { clearOf } from "./badge-placement.js";
import { type Vec } from "./plane.js";

type Clear = (p: Point) => boolean;

/** Each forbidden region (a box expanded by a disk, or a viewport half
 * plane) cuts a single interval out of a chord. Leave the interval through
 * its far boundary, then check again in case another interval overlaps it. */
function slide(
  at: (t: number) => Point,
  start: number,
  end: number,
  tests: Clear[],
) {
  let t = start;
  for (let i = 0; i <= tests.length; i++) {
    const point = at(t);
    const clear = tests.find((test) => !test(point));
    if (!clear) return t;
    if (!clear(at(end))) return;
    let far = end;
    for (let k = 0; k < 54; k++) {
      const mid = (t + far) / 2;
      if (clear(at(mid))) far = mid;
      else t = mid;
    }
    t = far;
  }
}

function chord(a: Vec, b: Vec) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1];
  const length = Math.hypot(dx, dy);
  const at = (t: number): Point => [a[0] + dx * t, a[1] + dy * t];
  return {
    at,
    length,
    project: ([x, y]: Point) =>
      Math.max(
        0,
        Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)),
      ),
  };
}

/** Project onto each subpath, then compare travel along it, even at bends. */
function nearest(
  origin: Point,
  { lines, error }: ReturnType<typeof boundedPolylines>,
  tests: Clear[],
) {
  let best: Point | undefined,
    distance = Infinity;
  for (const line of lines) {
    const chords = line.slice(1).map((b, i) => chord(line[i], b));
    let offset = 0,
      anchor = 0,
      gap = Infinity;
    for (const { length, at, project } of chords) {
      const t = project(origin);
      const [x, y] = at(t);
      const d = Math.hypot(x - origin[0], y - origin[1]);
      if (d < gap) {
        gap = d;
        anchor = offset + t * length;
      }
      offset += length;
    }
    offset = 0;
    for (const { length, at } of chords) {
      const start = Math.max(0, Math.min(1, (anchor - offset) / length));
      for (const end of [0, 1]) {
        // At the subdivision cap only chord endpoints are certain to lie on the curve.
        const t = slide(at, error > 2 ? end : start, end, tests);
        if (t === undefined) continue;
        const d = gap + Math.abs(offset + t * length - anchor);
        if (d < distance) {
          distance = d;
          best = at(t);
        }
      }
      offset += length;
    }
  }
  return best;
}

export function slideNumber(
  origin: Point,
  boxes: LayoutBox[],
  bounds: Parameters<typeof viewport>[0],
  near: Point[],
  size: number,
  path: string,
) {
  const [x, y, w, h] = viewport(bounds);
  const r = stepExtent(size);
  const neighbour = stepBox([0, 0], 0, size);
  const tests = (margin: number): Clear[] => [
    (p) => p[0] >= x + r,
    (p) => p[0] <= x + w - r,
    (p) => p[1] >= y + r,
    (p) => p[1] <= y + h - r,
    ...boxes.map((box) => (p: Point) => clearOf(p, box, margin, size)),
    // A pair must have exactly the same clearance in either placement order.
    ...near.map(
      ([a, b]) =>
        (p: Point) =>
          clearOf(
            [Math.abs(p[0] - a), Math.abs(p[1] - b)],
            neighbour,
            margin,
            size,
          ),
    ),
  ];
  const clear = tests(0);
  if (clear.every((test) => test(origin))) return origin;
  const route = boundedPolylines(path);
  return (
    nearest(origin, route, tests(3)) ?? nearest(origin, route, clear) ?? origin
  );
}
