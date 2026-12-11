/** Column Hermite normal form H = A V, with V unimodular. All matrices
 * are row-major. Only integer column additions, swaps and sign changes
 * are used, so the trailing columns of V span the full integer kernel. */
export interface IntegerHermite {
  rows: bigint[][];
  transform: bigint[][];
  /** Source row containing each successive nonzero column's pivot. */
  pivots: number[];
}

type ColumnOperation =
  | Readonly<{
      kind: "subtract";
      target: number;
      source: number;
      factor: bigint;
    }>
  | Readonly<{ kind: "swap"; target: number; source: number }>
  | Readonly<{ kind: "negate"; target: number }>;

export interface HermiteArithmetic {
  add(a: bigint, b: bigint): bigint;
  subtract(a: bigint, b: bigint): bigint;
  multiply(a: bigint, b: bigint): bigint;
  divide(a: bigint, b: bigint): bigint;
  remainder(a: bigint, b: bigint): bigint;
  negate(a: bigint): bigint;
}

interface Operations extends HermiteArithmetic {
  work?: (count: number) => void;
  column?: (operation: ColumnOperation) => void;
}

const exact: Operations = {
  add: (a, b) => a + b,
  subtract: (a, b) => a - b,
  multiply: (a, b) => a * b,
  divide: (a, b) => a / b,
  remainder: (a, b) => a % b,
  negate: (a) => -a,
};

function subtractColumn(
  matrix: bigint[][],
  target: number,
  source: number,
  factor: bigint,
  op: Operations,
): void {
  for (const row of matrix)
    row[target] = op.subtract(row[target], op.multiply(factor, row[source]));
  op.column?.({ kind: "subtract", target, source, factor });
}

function reducePair(
  matrix: bigint[][],
  row: number,
  p: number,
  c: number,
  op: Operations,
): void {
  while (matrix[row][c] !== 0n) {
    const quotient = op.divide(matrix[row][p], matrix[row][c]);
    subtractColumn(matrix, p, c, quotient, op);
    op.work?.(matrix.length);
    for (const cells of matrix) [cells[p], cells[c]] = [cells[c], cells[p]];
    op.column?.({ kind: "swap", target: p, source: c });
  }
}

function pivotRow(
  matrix: bigint[][],
  row: number,
  pivot: number,
  width: number,
  op: Operations,
): boolean {
  op.work?.(width + 1);
  for (let column = pivot + 1; column < width; column++)
    reducePair(matrix, row, pivot, column, op);
  let divisor = matrix[row][pivot];
  if (divisor === 0n) return false;
  if (divisor < 0n) {
    for (const cells of matrix) cells[pivot] = op.negate(cells[pivot]);
    divisor = op.negate(divisor);
    op.column?.({ kind: "negate", target: pivot });
  }
  for (let column = 0; column < pivot; column++) {
    const value = matrix[row][column];
    const floor = op.subtract(
      op.divide(value, divisor),
      op.remainder(value, divisor) < 0n ? 1n : 0n,
    );
    subtractColumn(matrix, column, pivot, floor, op);
  }
  return true;
}

/** The identity appended below A carries exactly the same column operations.
 * Inputs are copied; the caller's source rows remain available for checking. */
export function integerHermite(
  input: readonly (readonly bigint[])[],
  width: number,
  op: Operations = exact,
): IntegerHermite {
  if (
    !Number.isSafeInteger(width) ||
    width < 0 ||
    input.some((row) => row.length !== width)
  )
    throw new RangeError("Invalid integer matrix dimensions");
  const matrix = [
    ...input.map((row) => [...row]),
    ...Array.from({ length: width }, (_, i) =>
      Array.from({ length: width }, (_, j) => (i === j ? 1n : 0n)),
    ),
  ];
  const pivots: number[] = [];
  for (let row = 0; row < input.length && pivots.length < width; row++)
    if (pivotRow(matrix, row, pivots.length, width, op)) pivots.push(row);
  return {
    rows: matrix.slice(0, input.length),
    transform: matrix.slice(input.length),
    pivots,
  };
}
