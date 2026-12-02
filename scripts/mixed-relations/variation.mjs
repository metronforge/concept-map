import { solveLinearEqualities } from "../../dist/layout/relations/linear.js";
import {
  add,
  divide,
  multiply,
  negate,
  one,
  ratio,
  zero,
} from "../../dist/layout/relations/rational.js";
import { projectWitness } from "./project-witness.mjs";
import { sourceEqualities } from "./feasible.mjs";
import { checkFeasibleWitness } from "./check-feasible.mjs";
import { checkVariationWitness } from "./check-variation.mjs";

const subtract = (a, b) => add(a, negate(b));

// From a feasible point, take a positive step up to one along a supplied
// direction. Each decreasing source gap caps the step at slack / -slope.
function shift(graph, point, direction) {
  const values = [zero, ...point];
  const steps = [zero, ...direction];
  let parameter = one;
  for (const { from, to, weight } of graph.edges) {
    const slope = subtract(steps[to], steps[from]);
    if (slope.numerator >= 0n) continue;
    const slack = subtract(
      subtract(values[to], values[from]),
      ratio(BigInt(weight)),
    );
    const bound = divide(slack, negate(slope));
    if (subtract(bound, parameter).numerator < 0n) parameter = bound;
  }
  if (parameter.numerator <= 0n) return null;
  return point.map((value, i) => {
    const r = add(value, multiply(parameter, direction[i]));
    return [String(r.numerator), String(r.denominator)];
  });
}

// Tight bounds constrain the initial direction; slack bounds only cap its step.
// A nonzero cone direction can be rescaled to have some signed coordinate >= 1.
function* coupledDirections(graph, point, basis, coordinate) {
  const values = [zero, ...point];
  const tight = graph.edges
    .filter(
      ({ from, to, weight }) =>
        subtract(subtract(values[to], values[from]), ratio(BigInt(weight)))
          .numerator === 0n,
    )
    .map((edge) => ({ ...edge, weight: 0 }));
  const origin = point.map(() => zero);
  for (let i = 1; i <= point.length; i++) {
    if (coordinate !== undefined && i !== coordinate + 1) continue;
    for (const [from, to] of [
      [0, i],
      [i, 0],
    ]) {
      const cone = {
        ...graph,
        edges: [...tight, { from, to, weight: 1 }],
      };
      const direction = projectWitness(cone, origin, basis);
      if (direction)
        yield direction.map(([n, d]) => ratio(BigInt(n), BigInt(d)));
    }
  }
}

// Sufficient underdetermination test over rationals. Null has no uniqueness
// certificate; every accepted pair is checked against the original input rows.
// An optional coordinate restricts the search and the independent check.
export function variationWitness(system, graph, rows, first, coordinate) {
  if (
    coordinate !== undefined &&
    (!Number.isInteger(coordinate) ||
      coordinate < 0 ||
      coordinate >= graph.variables.length)
  )
    return null;
  if (!checkFeasibleWitness(graph, rows, first)) return null;
  const result = solveLinearEqualities(graph.variables, [
    ...sourceEqualities(system, graph),
    ...rows,
  ]);
  if (result.status !== "underdetermined") return null;
  const point = first.map(([n, d]) => ratio(BigInt(n), BigInt(d)));
  for (const direction of result.basis) {
    if (coordinate !== undefined && direction[coordinate].numerator === 0n)
      continue;
    for (const signed of [direction, direction.map(negate)]) {
      const second = shift(graph, point, signed);
      if (
        second &&
        checkVariationWitness(graph, rows, [first, second], coordinate)
      )
        return second;
    }
  }
  for (const direction of coupledDirections(
    graph,
    point,
    result.basis,
    coordinate,
  )) {
    const second = shift(graph, point, direction);
    if (
      second &&
      checkVariationWitness(graph, rows, [first, second], coordinate)
    )
      return second;
  }
  return null;
}
