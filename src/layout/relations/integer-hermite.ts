/** Column Hermite normal form H = A V, with V unimodular. All matrices
 * are row-major. Only integer column additions, swaps and sign changes
 * are used, so the trailing columns of V span the full integer kernel. */
export interface IntegerHermite {
  rows: bigint[][];
  transform: bigint[][];
  /** Source row containing each successive nonzero column's pivot. */
  pivots: number[];
}

function subtractColumn(
  matrix: bigint[][],
  target: number,
  source: number,
  factor: bigint,
): void {
  for (const row of matrix) row[target] -= factor * row[source];
}

function reducePair(
  matrix: bigint[][],
  row: number,
  p: number,
  c: number,
): void {
  while (matrix[row][c] !== 0n) {
    const quotient = matrix[row][p] / matrix[row][c];
    subtractColumn(matrix, p, c, quotient);
    for (const cells of matrix) [cells[p], cells[c]] = [cells[c], cells[p]];
  }
}

function pivotRow(
  matrix: bigint[][],
  row: number,
  pivot: number,
  width: number,
): boolean {
  for (let column = pivot + 1; column < width; column++)
    reducePair(matrix, row, pivot, column);
  let divisor = matrix[row][pivot];
  if (divisor === 0n) return false;
  if (divisor < 0n) {
    for (const cells of matrix) cells[pivot] = -cells[pivot];
    divisor = -divisor;
  }
  for (let column = 0; column < pivot; column++) {
    const value = matrix[row][column];
    const floor = value / divisor - (value % divisor < 0n ? 1n : 0n);
    subtractColumn(matrix, column, pivot, floor);
  }
  return true;
}

/** The identity appended below A carries exactly the same column operations.
 * Inputs are copied; the caller's source rows remain available for checking. */
export function integerHermite(
  input: readonly (readonly bigint[])[],
  width: number,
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
    if (pivotRow(matrix, row, pivots.length, width)) pivots.push(row);
  return {
    rows: matrix.slice(0, input.length),
    transform: matrix.slice(input.length),
    pivots,
  };
}
