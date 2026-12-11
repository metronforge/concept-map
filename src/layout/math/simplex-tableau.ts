import type { Rational } from "./rational.js";
import type { RationalOperations } from "./rational-operations.js";

export interface SimplexExecution {
  readonly dualWeights?: boolean;
  readonly op: RationalOperations;
  readonly checkpoint: (stage: "scan" | "rebuild") => void;
}

export interface Tableau {
  readonly execution: SimplexExecution;
  rows: Rational[][];
  rhs: Rational[];
  basis: number[];
  costs: Rational[];
  reduced: Rational[];
}

export const sign = (r: Rational) =>
  r.numerator > 0n ? 1 : r.numerator < 0n ? -1 : 0;
export const minus = (
  { add, negate }: RationalOperations,
  a: Rational,
  b: Rational,
) => add(a, negate(b));

export function pivot(t: Tableau, row: number, column: number) {
  t.execution.checkpoint("rebuild");
  const { op } = t.execution;
  const { divide, multiply } = op;
  const scale = t.rows[row][column];
  t.rows[row] = t.rows[row].map((v) => divide(v, scale));
  t.rhs[row] = divide(t.rhs[row], scale);
  for (let i = 0; i < t.rows.length; i++) {
    const factor = t.rows[i][column];
    if (i === row || !sign(factor)) continue;
    t.rows[i] = t.rows[i].map((v, j) =>
      minus(op, v, multiply(factor, t.rows[row][j])),
    );
    t.rhs[i] = minus(op, t.rhs[i], multiply(factor, t.rhs[row]));
  }
  const factor = t.reduced[column];
  t.reduced = t.reduced.map((v, j) =>
    minus(op, v, multiply(factor, t.rows[row][j])),
  );
  t.basis[row] = column;
}

export function price(t: Tableau) {
  t.execution.checkpoint("rebuild");
  const { op } = t.execution;
  const { multiply } = op;
  t.reduced = t.costs.map((cost, j) =>
    t.rows.reduce(
      (d, row, i) => minus(op, d, multiply(t.costs[t.basis[i]], row[j])),
      cost,
    ),
  );
}
