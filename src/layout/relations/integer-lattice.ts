import { equalityRows } from "../math/affine-state.js";
import { integerHermite } from "../math/integer-hermite.js";
import {
  add,
  divide,
  multiply,
  negate,
  one,
  ratio,
  zero,
} from "../math/rational.js";
import type { Rational } from "../math/rational.js";
import type { LinearRelation } from "../math/linear.js";

export interface IntegerLattice {
  status: "feasible";
  point: bigint[];
  /** Columns U in x = point + U z, for every integer z. */
  basis: bigint[][];
}

export type IntegerLatticeResult =
  | IntegerLattice
  | {
      status: "gridContradictory";
      /** Rational weights over original equality rows: y A integral, y b not. */
      proof: Rational[];
    };

const dot = (a: readonly Rational[], b: readonly Rational[]) =>
  a.reduce((sum, value, i) => add(sum, multiply(value, b[i])), zero);

/** Substitution carries original-row weights, independently of the integer
 * column operations. For a pivot these weights express a coordinate of V⁻¹x,
 * hence their combination of source coefficients is always integral. */
function substitution(
  rows: bigint[][],
  constants: Rational[],
  pivots: number[],
): Rational[][] {
  const weights: Rational[][] = [];
  for (let i = 0; i < rows.length; i++) {
    let combination = constants.map((_, j) => (i === j ? one : zero));
    for (let k = 0; k < pivots.length && pivots[k] < i; k++)
      combination = combination.map((v, j) =>
        add(v, negate(multiply(ratio(rows[i][k]), weights[pivots[k]][j]))),
      );
    const column = pivots.indexOf(i);
    if (column >= 0)
      combination = combination.map((v) => divide(v, ratio(rows[i][column])));
    weights.push(combination);
  }
  return weights;
}

function contradiction(
  weights: Rational[][],
  constants: Rational[],
  pivots: number[],
): Rational[] | null {
  for (let i = 0; i < weights.length; i++) {
    const value = dot(weights[i], constants);
    if (pivots.includes(i)) {
      if (value.denominator !== 1n) return weights[i];
    } else if (value.numerator !== 0n) {
      // A rational inconsistency also rules out integers: y A = 0, y b = 1/2.
      return weights[i].map((w) => divide(w, multiply(ratio(2n), value)));
    }
  }
  return null;
}

/** Exact integer solutions of integer equalities, without changing the
 * rational affine state. No search or arithmetic-size budget is imposed. */
export function integerLattice(
  variables: readonly string[],
  relations: readonly LinearRelation[],
): IntegerLatticeResult {
  if (new Set(variables).size !== variables.length)
    throw new Error("Duplicate linear variable");
  const source = equalityRows(variables, relations);
  const constants = source.map((row) => row.constant);
  const { rows, transform, pivots } = integerHermite(
    source.map((row) => row.cells.map((v) => v.numerator)),
    variables.length,
  );
  const weights = substitution(rows, constants, pivots);
  const proof = contradiction(weights, constants, pivots);
  if (proof) return { status: "gridContradictory", proof };
  const fixed = pivots.map((i) => dot(weights[i], constants).numerator);
  return {
    status: "feasible",
    point: transform.map((row) =>
      fixed.reduce((sum, v, i) => sum + row[i] * v, 0n),
    ),
    basis: variables
      .slice(pivots.length)
      .map((_, j) => transform.map((row) => row[j + pivots.length])),
  };
}
