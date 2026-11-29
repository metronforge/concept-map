import { add, multiply, ratio, zero } from "./rational.js";
import type { Rational } from "./rational.js";
import type { LinearRelation } from "./linear.js";

type Claim =
  | { status: "contradictory"; witness: Rational[] }
  | { status: "determined"; values: Rational[] }
  | { status: "underdetermined"; particular: Rational[]; basis: Rational[][] };

function matrix(variables: string[], relations: LinearRelation[]): bigint[][] {
  const index = new Map(variables.map((name, column) => [name, column]));
  if (index.size !== variables.length)
    throw new Error("Duplicate linear variable");
  return relations.map((relation) => {
    const row = variables.map(() => 0n);
    for (const term of relation.terms) {
      const column = index.get(term.variable);
      if (column === undefined)
        throw new Error(`Unknown linear variable: ${term.variable}`);
      if (
        typeof term.coefficient !== "bigint" &&
        !Number.isSafeInteger(term.coefficient)
      )
        throw new RangeError("Unsafe coefficient");
      row[column] += BigInt(term.coefficient);
    }
    return row;
  });
}

function rank(input: bigint[][], columns: number): number {
  const rows = input.map((row) => [...row]);
  let pivots = 0;
  for (let column = 0; column < columns; column++) {
    const found = rows.findIndex(
      (row, index) => index >= pivots && row[column] !== 0n,
    );
    if (found < 0) continue;
    [rows[pivots], rows[found]] = [rows[found], rows[pivots]];
    for (let index = pivots + 1; index < rows.length; index++) {
      const factor = rows[index][column];
      if (factor === 0n) continue;
      const pivot = rows[pivots][column];
      rows[index] = rows[index].map(
        (value, at) => pivot * value - factor * rows[pivots][at],
      );
    }
    pivots++;
  }
  return pivots;
}

function equals(a: Rational, b: Rational): boolean {
  return (
    a.denominator !== 0n &&
    b.denominator !== 0n &&
    a.numerator * b.denominator === b.numerator * a.denominator
  );
}

function dot(row: bigint[], values: Rational[]): Rational {
  return row.reduce(
    (sum, value, index) => add(sum, multiply(ratio(value), values[index])),
    zero,
  );
}

function satisfies(
  rows: bigint[][],
  right: bigint[],
  values: Rational[],
  columns: number,
): boolean {
  return (
    values.length === columns &&
    rows.every((row, index) => equals(dot(row, values), ratio(right[index])))
  );
}

function checksConflict(
  rows: bigint[][],
  right: bigint[],
  witness: Rational[],
  columns: number,
): boolean {
  if (witness.length !== rows.length) return false;
  const left = Array.from({ length: columns }, (_, column) =>
    dot(
      rows.map((row) => row[column]),
      witness,
    ),
  );
  return (
    left.every((value) => equals(value, zero)) &&
    !equals(dot(right, witness), zero)
  );
}

function checksBasis(
  rows: bigint[][],
  directions: Rational[][],
  columns: number,
): boolean {
  if (directions.length !== columns - rank(rows, columns)) return false;
  if (
    !directions.every((direction) =>
      satisfies(
        rows,
        rows.map(() => 0n),
        direction,
        columns,
      ),
    )
  )
    return false;
  const integers = directions.map((direction) => {
    const factor = direction.reduce(
      (product, value) => product * value.denominator,
      1n,
    );
    return direction.map(
      (value) => (value.numerator * factor) / value.denominator,
    );
  });
  return rank(integers, columns) === directions.length;
}

/** Check exact equality certificates using only the source equations and claim. */
export function checkLinearEqualities(
  variables: string[],
  relations: LinearRelation[],
  claim: Claim,
): boolean {
  const rows = matrix(variables, relations);
  const right = relations.map((relation) => {
    if (
      typeof relation.constant !== "bigint" &&
      !Number.isSafeInteger(relation.constant)
    )
      throw new RangeError("Unsafe constant");
    return BigInt(relation.constant);
  });
  const columns = variables.length;
  if (claim.status === "contradictory")
    return checksConflict(rows, right, claim.witness, columns);
  if (claim.status === "determined")
    return (
      rank(rows, columns) === columns &&
      satisfies(rows, right, claim.values, columns)
    );
  if (!satisfies(rows, right, claim.particular, columns)) return false;
  return checksBasis(rows, claim.basis, columns);
}
