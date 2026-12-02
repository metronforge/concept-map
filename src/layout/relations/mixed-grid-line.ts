import { add, negate, ratio } from "./rational.js";
import type { Rational } from "./rational.js";
import type { LinearRelation } from "./linear.js";
import type { MixedGraph } from "./mixed-rows.js";
import { checkMixedFeasible } from "./check-mixed-feasible.js";
import { checkMixedGrid } from "./check-mixed-grid.js";

function gcd(a: bigint, b: bigint): bigint {
  while (b !== 0n) [a, b] = [b, a % b];
  return a < 0n ? -a : a;
}

function direction(point: Rational[], seed: Rational[]): bigint[] | null {
  const delta = seed.map((v, i) => add(v, negate(point[i])));
  const denominator = delta.reduce(
    (d, v) => (d / gcd(d, v.denominator)) * v.denominator,
    1n,
  );
  const integers = delta.map(
    (v) => v.numerator * (denominator / v.denominator),
  );
  const divisor = integers.reduce(gcd, 0n);
  return divisor === 0n ? null : integers.map((v) => v / divisor);
}

/** Try the two primitive integer steps along a checked rational seed line.
 * Each candidate is checked against every original row. This is a fixed pair
 * of proposals, not a search or a proof that other grid points do not exist.
 * Arithmetic bit size and wall time are not bounded.
 */
export function mixedGridLine(
  graph: MixedGraph,
  rows: LinearRelation[],
  point: Rational[],
  seed: Rational[],
): Rational[] | null {
  if (!checkMixedGrid(graph, rows, point)) return null;
  if (!checkMixedFeasible(graph, rows, seed)) return null;
  const step = direction(point, seed);
  if (!step) return null;
  for (const sign of [1n, -1n]) {
    const candidate = point.map((v, i) => add(v, ratio(sign * step[i])));
    if (checkMixedGrid(graph, rows, candidate)) return candidate;
  }
  return null;
}
