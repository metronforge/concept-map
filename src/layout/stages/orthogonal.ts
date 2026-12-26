import type { Vec } from "./plane.js";

export const lineEpsilon = 1e-6;

export function orthogonal(points: readonly Vec[], tolerance = 0) {
  return points
    .slice(1)
    .every(
      ([x, y], i) =>
        Math.abs(x - points[i][0]) <= tolerance ||
        Math.abs(y - points[i][1]) <= tolerance,
    );
}
