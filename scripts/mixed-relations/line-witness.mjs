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

// Exact intersection on ONE equality-preserving line, not a mixed-system
// infeasibility test. An empty interval rejects this line only.
export function lineWitness(graph, point, direction) {
  const values = [zero, ...point];
  const steps = [zero, ...direction];
  let lower = null;
  let upper = null;
  for (const edge of graph.edges) {
    const slope = subtract(steps[edge.to], steps[edge.from]);
    const gap = subtract(values[edge.to], values[edge.from]);
    const required = subtract(ratio(BigInt(edge.weight)), gap);
    if (slope.numerator === 0n) {
      if (required.numerator > 0n) return null;
      continue;
    }
    const bound = divide(required, slope);
    if (slope.numerator > 0n) {
      if (lower === null || compare(bound, lower) > 0n) lower = bound;
    } else if (upper === null || compare(bound, upper) < 0n) upper = bound;
  }
  if (lower !== null && upper !== null && compare(lower, upper) > 0n)
    return null;
  const parameter =
    lower !== null && compare(lower, zero) > 0n
      ? lower
      : upper !== null && compare(upper, zero) < 0n
        ? upper
        : zero;
  return point.map((value, i) => {
    const r = add(value, multiply(parameter, direction[i]));
    return [String(r.numerator), String(r.denominator)];
  });
}
