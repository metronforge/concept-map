import type { Vec } from "./plane.js";

export function orthogonal(points: readonly Vec[]) {
  return points
    .slice(1)
    .every(([x, y], i) => x === points[i][0] || y === points[i][1]);
}
