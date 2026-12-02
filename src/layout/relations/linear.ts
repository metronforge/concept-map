import { add, divide, multiply, negate, one, ratio, zero } from "./rational.js";
import type { Rational } from "./rational.js";

/** An internal integer equality; constants use the caller's coordinate unit. */
export interface LinearRelation {
  kind: "linear";
  terms: { variable: string; coefficient: number | bigint }[];
  constant: number | bigint;
}

type LinearResult =
  | { status: "contradictory"; witness: Rational[] }
  | { status: "determined"; values: Rational[] }
  | { status: "underdetermined"; particular: Rational[]; basis: Rational[][] };

type Row = { cells: Rational[]; right: Rational; origin: Rational[] };

function integer(value: number | bigint): Rational {
  if (typeof value === "bigint") return ratio(value);
  if (!Number.isSafeInteger(value))
    throw new RangeError(
      "Linear coefficients and constants must be safe integers",
    );
  return ratio(BigInt(value));
}

function rowsFor(variables: string[], relations: LinearRelation[]): Row[] {
  const indices = new Map(variables.map((id, index) => [id, index]));
  if (indices.size !== variables.length)
    throw new Error("Duplicate linear variable");
  return relations.map((relation, row) => {
    const cells = variables.map(() => zero);
    for (const { variable, coefficient } of relation.terms) {
      const column = indices.get(variable);
      if (column === undefined)
        throw new Error(`Unknown linear variable: ${variable}`);
      cells[column] = add(cells[column], integer(coefficient));
    }
    return {
      cells,
      right: integer(relation.constant),
      origin: relations.map((_, index) => (index === row ? one : zero)),
    };
  });
}

function subtractRows(target: Row, source: Row, factor: Rational): void {
  target.cells = target.cells.map((value, index) =>
    add(value, negate(multiply(factor, source.cells[index]))),
  );
  target.right = add(target.right, negate(multiply(factor, source.right)));
  target.origin = target.origin.map((value, index) =>
    add(value, negate(multiply(factor, source.origin[index]))),
  );
}

function reduce(rows: Row[], columns: number): number[] {
  const pivots: number[] = [];
  for (let column = 0; column < columns; column++) {
    const candidate = rows.findIndex(
      (row, index) =>
        index >= pivots.length && row.cells[column].numerator !== 0n,
    );
    if (candidate < 0) continue;
    const pivotRow = pivots.length;
    [rows[pivotRow], rows[candidate]] = [rows[candidate], rows[pivotRow]];
    const row = rows[pivotRow];
    const divisor = row.cells[column];
    row.cells = row.cells.map((value) => divide(value, divisor));
    row.right = divide(row.right, divisor);
    row.origin = row.origin.map((value) => divide(value, divisor));
    for (let index = 0; index < rows.length; index++) {
      if (index !== pivotRow && rows[index].cells[column].numerator !== 0n)
        subtractRows(rows[index], row, rows[index].cells[column]);
    }
    pivots.push(column);
  }
  return pivots;
}

/** Gaussian elimination over Q. The row transform carries a contradiction witness. */
export function solveLinearEqualities(
  variables: string[],
  relations: LinearRelation[],
): LinearResult {
  const rows = rowsFor(variables, relations);
  const pivots = reduce(rows, variables.length);
  const conflict = rows.find(
    (row) =>
      row.cells.every((value) => value.numerator === 0n) &&
      row.right.numerator !== 0n,
  );
  if (conflict) return { status: "contradictory", witness: conflict.origin };
  const particular = variables.map(() => zero);
  pivots.forEach((column, index) => (particular[column] = rows[index].right));
  if (pivots.length === variables.length)
    return { status: "determined", values: particular };
  const basis = variables.flatMap((_, free) => {
    if (pivots.includes(free)) return [];
    const vector = variables.map((_, column) => (column === free ? one : zero));
    pivots.forEach(
      (column, index) => (vector[column] = negate(rows[index].cells[free])),
    );
    return [vector];
  });
  return { status: "underdetermined", particular, basis };
}

/** Source-row transforms after exact reduction, for separately checked proposals.
 * This has the same unbounded elimination/arithmetic cost as the equality solver.
 */
export function reducedLinearCombinations(
  variables: string[],
  relations: LinearRelation[],
): Rational[][] {
  const rows = rowsFor(variables, relations);
  reduce(rows, variables.length);
  return rows.map((row) => row.origin);
}
