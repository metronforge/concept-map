/**
 * Curves as chords with a proven bound for checks. A Bézier curve lies in the
 * convex hull of its control points, so no point of a piece is further from
 * its chord than the furthest control point; a piece is split (de Casteljau)
 * until that distance is below the tolerance. An elliptical arc piece of
 * parametric span Δ lies within max(rx, ry)·(1 − cos(Δ/2)) of its chord.
 * When the depth limit stops the split first, the larger bound is returned
 * with the chords, so a check can subtract it instead of trusting them.
 */
import type { Vec } from "./plane.js";

/** Chords closer than this to the curve need no further split, in map units. */
export const FLATNESS = 1 / 1024;
/** At most 2^12 chords per curve or arc. */
const DEPTH = 12;

export interface Flattened {
  points: Vec[];
  /** No point of the curve is further than this from the chords. */
  error: number;
}

function segmentDistance(p: Vec, a: Vec, b: Vec): number {
  const dx = b[0] - a[0],
    dy = b[1] - a[1];
  const length = dx * dx + dy * dy;
  const t = length
    ? Math.max(
        0,
        Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / length),
      )
    : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}

const middle = (a: Vec, b: Vec): Vec => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/** Split control points at t = 1/2 (de Casteljau). */
function halves(points: Vec[]): [Vec[], Vec[]] {
  const left: Vec[] = [points[0]!];
  const right: Vec[] = [points.at(-1)!];
  let level = points;
  while (level.length > 1) {
    level = level.slice(1).map((p, i) => middle(level[i]!, p));
    left.push(level[0]!);
    right.unshift(level.at(-1)!);
  }
  return [left, right];
}

/** Chord ends after the first point of a quadratic or cubic Bézier curve. */
export function flattenBezier(points: Vec[]): Flattened {
  const out: Flattened = { points: [], error: 0 };
  const visit = (piece: Vec[], depth: number) => {
    const a = piece[0]!,
      b = piece.at(-1)!;
    const flat = Math.max(...piece.map((p) => segmentDistance(p, a, b)));
    if (flat <= FLATNESS || depth >= DEPTH) {
      out.error = Math.max(out.error, flat);
      out.points.push(b);
      return;
    }
    const [left, right] = halves(piece);
    visit(left, depth + 1);
    visit(right, depth + 1);
  };
  visit(points, 0);
  return out;
}

/** Chord ends for parameters in (0, 1] of an arc with radii `radius`; `at`
 * maps a parameter to its point. */
export function flattenArc(
  span: number,
  radius: number,
  at: (t: number) => Vec,
): Flattened {
  let pieces = 1;
  // 1 − cos(Δ/2) = 2 sin²(Δ/4), which keeps small spans exact.
  const sag = (n: number) => 2 * radius * Math.sin(Math.abs(span) / n / 4) ** 2;
  while (sag(pieces) > FLATNESS && pieces < 2 ** DEPTH) pieces *= 2;
  return {
    points: Array.from({ length: pieces }, (_, i) => at((i + 1) / pieces)),
    error: sag(pieces),
  };
}
