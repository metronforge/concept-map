import type { ResolvedMap } from "../../schema.js";
import { lineEpsilon } from "../stages/orthogonal.js";
import type { Vec } from "../stages/plane.js";
import { arrowRoom, type Segment } from "./route-room-metrics.js";

function parallelGap(
  [a, b]: Segment,
  [c, d]: Segment,
  overlap: number,
): number {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const u = (b[0] - a[0]) / length,
    v = (b[1] - a[1]) / length;
  if (Math.abs(u * (d[1] - c[1]) - v * (d[0] - c[0])) > lineEpsilon)
    return Infinity;
  const along = (p: Vec) => u * (p[0] - a[0]) + v * (p[1] - a[1]);
  const start = along(c),
    end = along(d);
  if (
    Math.min(length, Math.max(start, end)) -
      Math.max(0, Math.min(start, end)) <=
    overlap
  )
    return Infinity;
  return Math.abs(u * (c[1] - a[1]) - v * (c[0] - a[0]));
}

export function routingRoom(map: ResolvedMap, scale = 1) {
  const arrows = arrowRoom(map, scale);
  let gap = Infinity,
    pairedGap = Infinity;
  const problems = new Set<string>();
  for (const [i, a] of arrows.entries()) {
    if (a.clearance + lineEpsilon < 8 * scale) problems.add("clearance");
    if (a.own + lineEpsilon < 8 * scale) problems.add("ownClearance");
    if (a.cornerBad) problems.add("corner");
    if (a.border + lineEpsilon < 4 * scale) problems.add("border");
    if (a.detourBad) problems.add("detour");
    for (const b of arrows.slice(0, i)) {
      const paired =
        a.ends.every((id) => b.ends.includes(id)) &&
        b.ends.every((id) => a.ends.includes(id));
      for (const u of a.runs)
        for (const v of b.runs) {
          const distance = parallelGap(u, v, 16 * scale);
          gap = Math.min(gap, distance);
          if (paired) pairedGap = Math.min(pairedGap, distance);
          if (distance + lineEpsilon < (paired ? 12 : 6) * scale)
            problems.add(paired ? "pairedGap" : "gap");
        }
    }
  }
  return {
    clearance: Math.min(...arrows.map((a) => a.clearance)),
    ownClearance: Math.min(...arrows.map((a) => a.own)),
    corner: Math.min(...arrows.flatMap((a) => a.corners.map(([n]) => n))),
    gap,
    pairedGap,
    detour: Math.max(0, ...arrows.map((a) => a.detour)),
    problems: [...problems],
  };
}
