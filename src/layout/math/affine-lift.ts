import type { Rational } from "./rational.js";
import { zero } from "./rational.js";
import type { RationalOperations } from "./rational-operations.js";

export function exactDot(
  op: RationalOperations,
  a: readonly Rational[],
  b: readonly Rational[],
): Rational {
  return a.reduce(
    (sum, cell, i) => op.add(sum, op.multiply(cell, b[i]!)),
    zero,
  );
}

export function applyLift(
  op: RationalOperations,
  point: readonly Rational[],
  columns: readonly (readonly Rational[])[],
  parameters: readonly Rational[],
): Rational[] {
  return point.map((value, axis) =>
    columns.reduce(
      (sum, column, i) =>
        op.add(sum, op.multiply(column[axis]!, parameters[i]!)),
      value,
    ),
  );
}
