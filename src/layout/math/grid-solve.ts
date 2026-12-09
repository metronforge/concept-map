import type { Rational } from "../relations/rational.js";
import { integerDot, type GridArithmetic } from "./grid-arithmetic.js";
import type { IntegerEquation } from "./grid-equalities.js";
import type { GridTransform } from "./grid-hermite.js";

type TickSolution =
  | { readonly kind: "solved"; readonly fixed: readonly bigint[] }
  | { readonly kind: "excluded"; readonly weights: readonly Rational[] };

function eliminatedRows(
  transform: GridTransform,
  equations: readonly IntegerEquation[],
  index: number,
  rank: number,
  op: GridArithmetic,
): { multipliers: bigint[]; cells: bigint[] } {
  let cells = [...transform.rows[index]!];
  let multipliers: bigint[] = equations.map((_, i) => (i === index ? 1n : 0n));
  for (let j = rank - 1; j >= 0; j--) {
    const row = transform.pivots[j]!;
    const combination = cells[j]!;
    if (combination === 0n) continue;
    const scale = transform.rows[row]![j]!;
    multipliers = multipliers.map((value, i) =>
      op.int.subtract(
        op.int.multiply(value, scale),
        i === row ? combination : 0n,
      ),
    );
    cells = cells.map((value, i) =>
      op.int.subtract(
        op.int.multiply(value, scale),
        op.int.multiply(combination, transform.rows[row]![i]!),
      ),
    );
  }
  return { multipliers, cells };
}

function obstruction(
  transform: GridTransform,
  equations: readonly IntegerEquation[],
  index: number,
  rank: number,
  pivot: boolean,
  op: GridArithmetic,
): TickSolution {
  const { multipliers, cells } = eliminatedRows(
    transform,
    equations,
    index,
    rank,
    op,
  );
  const denominator = pivot
    ? cells[rank]!
    : op.int.multiply(
        2n,
        integerDot(
          op.int,
          multipliers,
          equations.map(({ bound }) => bound),
        ),
      );
  return {
    kind: "excluded",
    weights: multipliers.map((weight, i) =>
      op.fraction(op.int.multiply(weight, equations[i]!.scale), denominator),
    ),
  };
}

export function solveGridTransform(
  transform: GridTransform,
  equations: readonly IntegerEquation[],
  op: GridArithmetic,
): TickSolution {
  const { pivots, rows } = transform;
  const fixed: bigint[] = [];
  for (const [column, index] of pivots.entries()) {
    const left = integerDot(op.int, rows[index]!.slice(0, column), fixed);
    const constant = op.int.subtract(equations[index]!.bound, left);
    const coefficient = rows[index]![column]!;
    if (op.int.remainder(constant, coefficient) !== 0n)
      return obstruction(transform, equations, index, column, true, op);
    fixed.push(op.int.divide(constant, coefficient));
  }
  for (const [index, equation] of equations.entries()) {
    op.work(1);
    if (
      integerDot(op.int, rows[index]!.slice(0, fixed.length), fixed) !==
      equation.bound
    )
      return obstruction(transform, equations, index, fixed.length, false, op);
  }
  return { kind: "solved", fixed };
}
