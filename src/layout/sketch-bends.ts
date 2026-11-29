import type { ResolvedMap } from "../schema.js";
import type { LayoutResult } from "./types.js";
import type { Vec } from "./stages/plane.js";
import { polylines } from "./stages/paths.js";

export function resolvedBends(resolved: ResolvedMap): number {
  return turns(
    Object.values(resolved.edges).flatMap((edge) => polylines(edge.path)),
  );
}

export function bendCount(result: LayoutResult): number {
  return turns(Object.values(result.edges).map((edge) => edge.points));
}

function turns(lines: Vec[][]): number {
  let total = 0;
  for (const points of lines) {
    for (let i = 1; i < points.length - 1; i++) {
      const [a, b, c] = [points[i - 1], points[i], points[i + 1]];
      const ux = b[0] - a[0],
        uy = b[1] - a[1];
      const vx = c[0] - b[0],
        vy = c[1] - b[1];
      if (Math.abs(ux * vy - uy * vx) > 1e-7 || ux * vx + uy * vy < 0) total++;
    }
  }
  return total;
}
