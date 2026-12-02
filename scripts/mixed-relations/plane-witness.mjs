import {
  add,
  divide,
  multiply,
  negate,
  ratio,
  zero,
} from "../../dist/layout/relations/rational.js";

const subtract = (a, b) => add(a, negate(b));
const compare = (a, b) => subtract(a, b).numerator;

// Intersect a*t >= c, retaining exact endpoints and choosing nearest zero.
function parameter(rows) {
  let lower = null;
  let upper = null;
  for (const [a, c] of rows) {
    if (a.numerator === 0n) {
      if (c.numerator > 0n) return null;
      continue;
    }
    const bound = divide(c, a);
    if (a.numerator > 0n) {
      if (lower === null || compare(bound, lower) > 0n) lower = bound;
    } else if (upper === null || compare(bound, upper) < 0n) upper = bound;
  }
  if (lower !== null && upper !== null && compare(lower, upper) > 0n)
    return null;
  return lower !== null && compare(lower, zero) > 0n
    ? lower
    : upper !== null && compare(upper, zero) < 0n
      ? upper
      : zero;
}

// For a*t + b*u >= c, eliminate u by comparing every lower/upper pair.
// One-sided u bounds impose no restriction on t. This decides only this plane.
function project(rows) {
  const lower = [];
  const upper = [];
  const projected = [];
  for (const [a, b, c] of rows) {
    if (b.numerator === 0n) projected.push([a, c]);
    else {
      const target = b.numerator > 0n ? lower : upper;
      target.push([divide(a, b), divide(c, b)]);
    }
  }
  for (const [a, c] of lower)
    for (const [d, e] of upper)
      projected.push([subtract(a, d), subtract(c, e)]);
  return projected;
}

export function planeWitness(graph, point, first, second) {
  const values = [zero, ...point];
  const directions = [first, second].map((d) => [zero, ...d]);
  const rows = graph.edges.map(({ from, to, weight }) => [
    ...directions.map((d) => subtract(d[to], d[from])),
    subtract(ratio(BigInt(weight)), subtract(values[to], values[from])),
  ]);
  const t = parameter(project(rows));
  if (t === null) return null;
  const u = parameter(
    rows.map(([a, b, c]) => [b, subtract(c, multiply(a, t))]),
  );
  if (u === null) return null;
  return point.map((value, i) => {
    const r = add(value, add(multiply(t, first[i]), multiply(u, second[i])));
    return [String(r.numerator), String(r.denominator)];
  });
}
