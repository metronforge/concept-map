import { boundedPolylines } from "../schema/path-geometry/paths.js";
import { pathEnds, type Point } from "../model/path.js";

/** Linear interpolation on a chord, using distance rather than curve time. */
export function interpolate(a: Point, b: Point, fraction: number): Point {
  return [a[0] + (b[0] - a[0]) * fraction, a[1] + (b[1] - a[1]) * fraction];
}

export function firstIndex(count: number, matches: (index: number) => boolean) {
  let low = 0;
  let high = count;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (matches(middle)) high = middle;
    else low = middle + 1;
  }
  return low;
}

export function measurePath(path: string) {
  const chords: { from: Point; to: Point; start: number; end: number }[] = [];
  let length = 0;
  for (const line of boundedPolylines(path, true).lines) {
    for (let i = 1; i < line.length; i++) {
      const from = line[i - 1],
        to = line[i];
      const end = length + Math.hypot(to[0] - from[0], to[1] - from[1]);
      if (end > length) chords.push({ from, to, start: length, end });
      length = end;
    }
  }
  const origin = chords[0]?.from ?? pathEnds(path)[0];
  return {
    length,
    at(fraction: number): Point {
      if (!chords.length) return origin;
      const distance = Math.max(0, Math.min(1, fraction)) * length;
      const chord =
        chords[firstIndex(chords.length, (i) => chords[i].end >= distance)];
      return interpolate(
        chord.from,
        chord.to,
        (distance - chord.start) / (chord.end - chord.start),
      );
    },
  };
}
