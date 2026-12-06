import { viewport } from "../../schema/viewport.js";
import type { LayoutPoint as Point, LayoutBox as Box } from "../types.js";
import { badgeCandidates } from "./badge-candidates.js";

export function clearOf([x, y]: Point, [left, top, w, h]: Box, margin: number) {
  return (
    Math.hypot(
      Math.max(left - x, 0, x - left - w),
      Math.max(top - y, 0, y - top - h),
    ) >=
    8 + margin
  );
}

/** Keep clear numbers; otherwise take the nearest clear candidate. */
export function placeBadge(
  origin: Point,
  obstacles: Box[],
  bounds: Parameters<typeof viewport>[0],
  search: Box[] = obstacles,
): Point {
  const [left, top, width, height] = viewport(bounds);
  const inside = ([x, y]: Point) =>
    x >= left + 8 &&
    y >= top + 8 &&
    x <= left + width - 8 &&
    y <= top + height - 8;
  if (inside(origin) && obstacles.every((box) => clearOf(origin, box, 0)))
    return origin;
  const clear = ([x, y]: Point) =>
    x >= left + 8 &&
    y >= top + 8 &&
    x <= left + width - 8 &&
    y <= top + height - 8 &&
    search.every((box) => clearOf([x, y], box, 3));
  return firstClear(
    badgeCandidates(origin, Math.hypot(width, height)),
    clear,
    origin,
  );
}

/** All number candidates are ordered by movement cost before this search. */
export function firstClear(
  candidates: Iterable<Point>,
  clear: (point: Point) => boolean,
  fallback: Point,
): Point {
  for (const candidate of candidates) if (clear(candidate)) return candidate;
  return fallback;
}
