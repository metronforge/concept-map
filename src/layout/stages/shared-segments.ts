import type { ResolvedMap } from "../../schema.js";
import { polylines } from "./paths.js";
import type { Vec } from "./plane.js";

/** Two arrows that run along the same line for more than one unit. */
export interface SharedSegment {
  a: string;
  b: string;
  length: number;
}

/** Collinearity tolerance in map units. */
const ON_LINE = 1e-6;
/** Overlaps up to this length (map units) are not reported. */
const MIN_SHARED = 1;

type Segment = readonly [Vec, Vec];

function segments(path: string): Segment[] {
  return polylines(path, true).flatMap((line) =>
    line.slice(1).map((p, k): Segment => [line[k], p]),
  );
}

/** Length along which segment q lies on segment p; 0 unless collinear. */
function overlap([p1, p2]: Segment, [q1, q2]: Segment): number {
  const dx = p2[0] - p1[0],
    dy = p2[1] - p1[1];
  const len = Math.hypot(dx, dy);
  if (len === 0) return 0;
  const ux = dx / len,
    uy = dy / len;
  const off = (q: Vec) => Math.abs(ux * (q[1] - p1[1]) - uy * (q[0] - p1[0]));
  if (off(q1) > ON_LINE || off(q2) > ON_LINE) return 0;
  const t1 = ux * (q1[0] - p1[0]) + uy * (q1[1] - p1[1]);
  const t2 = ux * (q2[0] - p1[0]) + uy * (q2[1] - p1[1]);
  return Math.max(
    0,
    Math.min(len, Math.max(t1, t2)) - Math.max(0, Math.min(t1, t2)),
  );
}

function longestOverlap(a: Segment[], b: Segment[]): number {
  let best = 0;
  for (const p of a) for (const q of b) best = Math.max(best, overlap(p, q));
  return best;
}

/**
 * Pairs of different arrows that share a straight stretch longer than one
 * unit, sorted by `a`, then `b`. Touching at a point, crossing and running
 * parallel with any gap are not sharing.
 */
export function sharedSegments(resolved: ResolvedMap): SharedSegment[] {
  const edges = Object.entries(resolved.edges)
    .sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0))
    .map(([id, e]) => ({ id, segments: segments(e.path) }));
  const out: SharedSegment[] = [];
  for (let i = 0; i < edges.length; i++)
    for (let j = i + 1; j < edges.length; j++) {
      const length = longestOverlap(edges[i].segments, edges[j].segments);
      if (length > MIN_SHARED)
        out.push({
          a: edges[i].id,
          b: edges[j].id,
          length: Math.round(length * 1000) / 1000,
        });
    }
  return out;
}
