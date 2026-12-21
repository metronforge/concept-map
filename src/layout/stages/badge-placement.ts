import { viewport } from "../../schema/viewport.js";
import { STEP_EXTENT, STEP_RADIUS } from "../node-attachments.js";
import type { LayoutPoint as Point, LayoutBox as Box } from "../types.js";
import { badgeCandidates } from "./badge-candidates.js";
import { circleRectGap } from "./plane.js";

export function clearOf(point: Point, box: Box, margin: number) {
  return circleRectGap(point, STEP_RADIUS + margin, box) >= 0;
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
    x >= left + STEP_EXTENT &&
    y >= top + STEP_EXTENT &&
    x <= left + width - STEP_EXTENT &&
    y <= top + height - STEP_EXTENT;
  if (inside(origin) && obstacles.every((box) => clearOf(origin, box, 0)))
    return origin;
  const clear = (point: Point) =>
    inside(point) && search.every((box) => clearOf(point, box, 3));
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
