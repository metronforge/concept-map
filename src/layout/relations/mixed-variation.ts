import { add, divide, multiply, negate, one, ratio, zero } from "./rational.js";
import type { Rational } from "./rational.js";
import { solveLinearEqualities } from "./linear.js";
import type { LinearRelation } from "./linear.js";
import type { MixedGraph } from "./mixed-rows.js";
import { projectAffineFeasible } from "./mixed-feasible.js";
import { checkMixedFeasible } from "./check-mixed-feasible.js";
import { checkMixedVariation } from "./check-mixed-variation.js";

const subtract = (a: Rational, b: Rational): Rational => add(a, negate(b));

// Slack bounds cap a positive step along the homogeneous direction.
function shift(
  graph: MixedGraph,
  point: Rational[],
  direction: Rational[],
): Rational[] | null {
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
  return point.map((v, i) => add(v, multiply(parameter, direction[i])));
}

function* coupledDirections(
  graph: MixedGraph,
  point: Rational[],
  basis: Rational[][],
  maxRows: number,
  coordinate?: number,
): Generator<Rational[]> {
  const values = [zero, ...point];
  const tight = graph.edges
    .filter(
      ({ from, to, weight }) =>
        subtract(subtract(values[to], values[from]), ratio(BigInt(weight)))
          .numerator === 0n,
    )
    .map((edge) => ({ ...edge, weight: 0 }));
  for (let i = 1; i <= point.length; i++) {
    if (coordinate !== undefined && i !== coordinate + 1) continue;
    for (const [from, to] of [
      [0, i],
      [i, 0],
    ]) {
      const cone = {
        variables: graph.variables,
        edges: [...tight, { from, to, weight: 1 }],
      };
      const direction = projectAffineFeasible(
        cone,
        point.map(() => zero),
        basis,
        maxRows,
      );
      if (direction) yield direction;
    }
  }
}

function* directions(
  graph: MixedGraph,
  point: Rational[],
  basis: Rational[][],
  maxRows: number,
  coordinate?: number,
): Generator<Rational[]> {
  for (const direction of basis) {
    if (coordinate !== undefined && direction[coordinate].numerator === 0n)
      continue;
    yield direction;
    yield direction.map(negate);
  }
  yield* coupledDirections(graph, point, basis, maxRows, coordinate);
}

/** Return a second rational feasible point, optionally moving one coordinate.
 * First try signed equality basis lines, then project tight-bound motion cones.
 * maxRows counts input and generated rows per signed affine cone search, with
 * at most 2 * variable count searches (two for a requested coordinate).
 * It does not bound equality elimination, bit size, checking cost or wall time.
 * Null means no witness, including exhaustion, never fixedness or uniqueness.
 */
export function projectMixedVariation(
  graph: MixedGraph,
  rows: LinearRelation[],
  first: Rational[],
  maxRows: number,
  coordinate?: number,
): Rational[] | null {
  if (!Number.isSafeInteger(maxRows) || maxRows < 0)
    throw new RangeError(
      "Mixed projection row budget must be a nonnegative safe integer",
    );
  if (
    coordinate !== undefined &&
    (!Number.isInteger(coordinate) ||
      coordinate < 0 ||
      coordinate >= graph.variables.length)
  )
    return null;
  if (!checkMixedFeasible(graph, rows, first)) return null;
  const result = solveLinearEqualities(graph.variables, rows);
  if (result.status !== "underdetermined") return null;
  for (const direction of directions(
    graph,
    first,
    result.basis,
    maxRows,
    coordinate,
  )) {
    const second = shift(graph, first, direction);
    if (second && checkMixedVariation(graph, rows, [first, second], coordinate))
      return second;
  }
  return null;
}
