import type { Vec } from "./plane.js";

/** Parameters of interior axis extrema, merged with the usual chord samples. */
export function bezierTimes(points: Vec[]): number[] {
  const times = Array.from({ length: 16 }, (_, i) => (i + 1) / 16);
  for (const axis of [0, 1]) {
    const [p, q, r, s] = points.map((point) => point[axis]);
    const roots =
      points.length === 3
        ? linearRoot(p - 2 * q + r, q - p)
        : quadraticRoots(-p + 3 * q - 3 * r + s, 2 * (p - 2 * q + r), q - p);
    times.push(...roots.filter((t) => t > 0 && t < 1));
  }
  return [...new Set(times)].sort((a, b) => a - b);
}

function linearRoot(a: number, b: number): number[] {
  return a === 0 ? [] : [-b / a];
}

function quadraticRoots(a: number, b: number, c: number): number[] {
  if (a === 0) return linearRoot(b, c);
  const discriminant = b * b - 4 * a * c;
  if (discriminant < 0) return [];
  if (discriminant === 0) return [-b / (2 * a)];
  // Avoid cancellation when one root is close to zero.
  const q = -(b + (b < 0 ? -1 : 1) * Math.sqrt(discriminant)) / 2;
  return [q / a, c / q];
}
