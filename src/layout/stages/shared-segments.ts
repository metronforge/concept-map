import type { ResolvedMap } from "../../schema.js";
import { polylines } from "./paths.js";
import type { Vec } from "./plane.js";

/** Two arrows that run along the same line further than the tolerance. */
export interface SharedSegment {
  a: string;
  b: string;
  /** Longest shared straight stretch, in em of the text size. */
  length: number;
}

/** Collinearity tolerance in map units. */
const ON_LINE = 1e-6;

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
 * Arrows that meet at a box may share the stub into or out of it; two loops
 * on the same box may not.
 */
function judged(
  a: { from: string; to: string },
  b: { from: string; to: string },
): boolean {
  const loops = a.from === a.to && b.from === b.to && a.from === b.from;
  const common = [a.from, a.to].some((n) => n === b.from || n === b.to);
  return loops || !common;
}

/**
 * Pairs of different arrows that share a straight stretch longer than the
 * tolerance (map units), sorted by `a`, then `b`. Touching at a point, crossing and running
 * parallel with any gap are not sharing. Arrows with a common end box may
 * share the stub at that box, unless both are loops on it.
 */
export function sharedSegments(
  resolved: ResolvedMap,
  size: number,
  tolerance: number,
): SharedSegment[] {
  const edges = Object.entries(resolved.edges)
    .sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0))
    .map(([id, e]) => ({ id, edge: e, segments: segments(e.path) }));
  const out: SharedSegment[] = [];
  for (let i = 0; i < edges.length; i++)
    for (let j = i + 1; j < edges.length; j++) {
      if (!judged(edges[i].edge, edges[j].edge)) continue;
      const length = longestOverlap(edges[i].segments, edges[j].segments);
      if (length > tolerance)
        out.push({
          a: edges[i].id,
          b: edges[j].id,
          length: Math.round((length / size) * 100) / 100,
        });
    }
  return out;
}
