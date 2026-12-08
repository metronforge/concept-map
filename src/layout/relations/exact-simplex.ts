import {
  minus,
  pivot,
  price,
  sign,
  type SimplexExecution,
  type Tableau,
} from "./simplex-tableau.js";
/**
 * Two-phase simplex over the rationals for rows cells·y >= bound with free
 * variables y, using Bland's rule against cycling. Free y = y⁺ − y⁻; each row
 * gets a surplus and an artificial column, signed so its bound is
 * nonnegative. Phase one minimises the artificials; if that optimum is
 * positive, the reduced costs of the artificial columns give a Farkas vector
 * λ >= 0 with λᵀM = 0 and λᵀb > 0. Results are checked by callers, never here.
 */
import { one, zero } from "./rational.js";
import { exactOperations } from "./rational-operations.js";
import type { Rational } from "./rational.js";

export interface LpRow {
  cells: readonly Rational[];
  bound: Rational;
}

export type LpResult =
  | {
      status: "optimal";
      point: Rational[];
      value: Rational;
      weights?: Rational[];
    }
  | { status: "infeasible"; weights: Rational[] }
  | { status: "unbounded" };

const unmetered: SimplexExecution = {
  op: exactOperations,
  checkpoint: () => {},
};

/** Bland's rule: lowest entering index, ties in the ratio test by basis index. */
function iterate(t: Tableau, allowed: number): "optimal" | "unbounded" {
  const { op } = t.execution;
  for (;;) {
    t.execution.checkpoint("scan");
    const entering = t.reduced.findIndex((d, j) => j < allowed && sign(d) < 0);
    if (entering < 0) return "optimal";
    let leaving = -1;
    let best: Rational | undefined;
    for (let i = 0; i < t.rows.length; i++) {
      const a = t.rows[i][entering];
      if (sign(a) <= 0) continue;
      const ratioValue = op.divide(t.rhs[i], a);
      const order = best ? sign(minus(op, ratioValue, best)) : -1;
      if (order < 0 || (order === 0 && t.basis[i] < t.basis[leaving])) {
        leaving = i;
        best = ratioValue;
      }
    }
    if (leaving < 0) return "unbounded";
    pivot(t, leaving, entering);
  }
}

function initial(
  rows: readonly LpRow[],
  size: number,
  execution: SimplexExecution,
): Tableau {
  const { multiply, negate } = execution.op;
  const m = rows.length;
  const width = 2 * size + 2 * m;
  const tableau: Tableau = {
    execution,
    rows: [],
    rhs: [],
    basis: [],
    costs: [],
    reduced: [],
  };
  rows.forEach(({ cells, bound }, i) => {
    const s = sign(bound) < 0 ? negate(one) : one;
    const row = Array.from({ length: width }, () => zero);
    cells.forEach((c, j) => {
      row[j] = multiply(s, c);
      row[size + j] = negate(row[j]);
    });
    row[2 * size + i] = negate(s);
    row[2 * size + m + i] = one;
    tableau.rows.push(row);
    tableau.rhs.push(multiply(s, bound));
    tableau.basis.push(2 * size + m + i);
  });
  tableau.costs = Array.from({ length: width }, (_, j) =>
    j >= 2 * size + m ? one : zero,
  );
  price(tableau);
  return tableau;
}

/** Pivot zero-level artificials out of the basis, or drop redundant rows. */
function dropArtificials(t: Tableau, artificial: number) {
  for (let i = t.rows.length - 1; i >= 0; i--) {
    t.execution.checkpoint("scan");
    if (t.basis[i] < artificial) continue;
    const column = t.rows[i].findIndex(
      (v, j) => j < artificial && sign(v) !== 0,
    );
    if (column >= 0) pivot(t, i, column);
    else {
      t.rows.splice(i, 1);
      t.rhs.splice(i, 1);
      t.basis.splice(i, 1);
    }
  }
}

/** π_i = 1 − d(artificial_i); λ_i = σ_i π_i undoes the row's sign. */
function farkas(rows: readonly LpRow[], t: Tableau, artificial: number) {
  const { op } = t.execution;
  const { negate } = op;
  return rows.map((row, i) => {
    const pi = minus(op, one, t.reduced[artificial + i]);
    return sign(row.bound) < 0 ? negate(pi) : pi;
  });
}

function optimise(
  t: Tableau,
  size: number,
  artificial: number,
  objective: readonly Rational[],
): LpResult {
  const { op } = t.execution;
  const { add, multiply, negate } = op;
  const cost = (j: number) => objective[j] ?? zero;
  t.costs = t.costs.map((_, j) =>
    j < size ? cost(j) : j < 2 * size ? negate(cost(j - size)) : zero,
  );
  price(t);
  if (iterate(t, artificial) === "unbounded") return { status: "unbounded" };
  const values = Array.from({ length: artificial }, () => zero);
  t.basis.forEach((column, i) => (values[column] = t.rhs[i]));
  const point = Array.from({ length: size }, (_, j) =>
    minus(op, values[j], values[size + j]),
  );
  const value = point.reduce(
    (sum, v, j) => add(sum, multiply(cost(j), v)),
    zero,
  );
  if (!t.execution.dualWeights) return { status: "optimal", point, value };
  t.execution.checkpoint("rebuild");
  // For original row i, the signed surplus column is -sᵢeᵢ.
  // Its reduced cost is the multiplier of the original >= row.
  return {
    status: "optimal",
    point,
    value,
    weights: t.reduced.slice(2 * size, artificial),
  };
}

/** Minimise objective·y (zero when absent) subject to every row. */
export function solveLp(
  rows: readonly LpRow[],
  size: number,
  objective: readonly Rational[] = [],
  execution: SimplexExecution = unmetered,
): LpResult {
  const { add, multiply } = execution.op;
  const artificial = 2 * size + rows.length;
  const t = initial(rows, size, execution);
  iterate(t, t.costs.length);
  const infeasibility = t.rows.reduce(
    (sum, _, i) => add(sum, multiply(t.costs[t.basis[i]], t.rhs[i])),
    zero,
  );
  if (sign(infeasibility) > 0)
    return { status: "infeasible", weights: farkas(rows, t, artificial) };
  dropArtificials(t, artificial);
  return optimise(t, size, artificial, objective);
}
