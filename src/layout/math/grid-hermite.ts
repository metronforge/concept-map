import {
  integerHermite,
  type IntegerHermite,
} from "../relations/integer-hermite.js";
import { integerDot, type GridArithmetic } from "./grid-arithmetic.js";
import type { IntegerEquation } from "./grid-equalities.js";

export interface GridTransform extends IntegerHermite {
  inverse: bigint[][];
}

export function produceGridTransform(
  equations: readonly IntegerEquation[],
  width: number,
  op: GridArithmetic,
): GridTransform {
  const inverse: bigint[][] = Array.from({ length: width }, (_, i) =>
    Array.from({ length: width }, (_, j) => (i === j ? 1n : 0n)),
  );
  const hermite = integerHermite(
    equations.map(({ cells }) => cells),
    width,
    {
      ...op.int,
      work: op.work,
      column(operation) {
        const { target } = operation;
        if (operation.kind === "negate") {
          inverse[target] = inverse[target]!.map(op.int.negate);
        } else if (operation.kind === "swap") {
          const source = operation.source;
          [inverse[target], inverse[source]] = [
            inverse[source]!,
            inverse[target]!,
          ];
        } else {
          const { source, factor } = operation;
          inverse[source] = inverse[source]!.map((value, j) =>
            op.int.add(value, op.int.multiply(factor, inverse[target]![j]!)),
          );
        }
      },
    },
  );
  return { ...hermite, inverse };
}

function transpose(
  matrix: readonly (readonly bigint[])[],
  width: number,
): bigint[][] {
  return Array.from({ length: width }, (_, j) => matrix.map((row) => row[j]!));
}

function pivotCoverage(
  matrix: GridTransform,
  width: number,
  op: GridArithmetic,
): boolean {
  const { rows, pivots } = matrix;
  if (pivots.length > width) return false;
  return (
    pivots.every((row, j) => {
      op.work(width + 1);
      return (
        row >= 0 &&
        row < rows.length &&
        (j === 0 || row > pivots[j - 1]!) &&
        rows[row]![j] !== 0n &&
        rows[row]!.every((value, i) => i <= j || value === 0n)
      );
    }) &&
    rows.every((row) => {
      op.work(width + 1);
      return row.every((value, i) => i < pivots.length || value === 0n);
    })
  );
}

/** Replay completeness without trusting Hermite's sequence of operations.
 * V W = I over integers makes x ↔ W x bijective over the original grid.
 * The triangular pivot subsystem forces exactly the leading coordinates. */
export function checkGridTransform(
  equations: readonly IntegerEquation[],
  width: number,
  matrix: GridTransform,
  op: GridArithmetic,
): boolean {
  const { rows, transform, inverse } = matrix;
  if (
    rows.length !== equations.length ||
    transform.length !== width ||
    inverse.length !== width
  )
    return false;
  const shapes = [rows, transform, inverse];
  if (shapes.some((m) => m.some((row) => row.length !== width))) return false;
  const forward = transpose(transform, width);
  const reverse = transpose(inverse, width);
  return (
    equations.every(({ cells }, i) =>
      forward.every(
        (column, j) => integerDot(op.int, cells, column) === rows[i]![j],
      ),
    ) &&
    transform.every((row, i) =>
      reverse.every(
        (column, j) => integerDot(op.int, row, column) === (i === j ? 1n : 0n),
      ),
    ) &&
    pivotCoverage(matrix, width, op)
  );
}
