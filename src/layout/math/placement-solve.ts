/** A point of the placement state nearest the targets, found with the exact
 * simplex in the free parameters of the equalities, or the rows that
 * contradict each other. */
import {
  add,
  multiply,
  negate,
  ratio,
  zero,
  type Rational,
} from "./rational.js";
import { solveLp, type LpRow } from "./exact-simplex.js";
import {
  cells,
  dot,
  type Explanation,
  type PlacementState,
  type Solution,
  type Target,
} from "./placement-state.js";

/** LP rows in (t, u): each inequality g·x >= w as (gᵀN)·t >= w − gᵀp, and
 * each target as u >= ±(x − target). */
function lpRows(
  state: PlacementState,
  targets: readonly Target[],
  vectors: readonly Rational[][],
  inequalities: readonly number[],
): LpRow[] {
  const { point, kernel } = state.equalities;
  const k = kernel.length;
  const width = k + targets.length;
  const lp = (t: Rational[], u: number, bound: Rational): LpRow => {
    const row = Array.from({ length: width }, () => zero);
    t.forEach((v, j) => (row[j] = v));
    if (u >= 0) row[k + u] = ratio(1n);
    return { cells: row, bound };
  };
  const bounds = vectors.map((g, n) =>
    lp(
      kernel.map((v) => dot(g, v)),
      -1,
      add(ratio(state.rows[inequalities[n]!]!.bound), negate(dot(g, point))),
    ),
  );
  const pulls = targets.flatMap(({ coordinate, target }, u) => {
    const c = state.coordinates.indexOf(coordinate);
    if (c < 0) throw new Error(`Unknown placement coordinate ${coordinate}`);
    const at = add(point[c]!, ratio(-target));
    const slope = kernel.map((n) => n[c]!);
    // u − slope·t >= at and u + slope·t >= −at.
    return [lp(slope.map(negate), u, at), lp(slope, u, negate(at))];
  });
  return [...bounds, ...pulls];
}

/** A point of every row that minimises Σ weight·|x − target|, or the rows
 * that contradict each other. Works in the free parameters t only. */
export function solve(
  state: PlacementState,
  targets: readonly Target[] = [],
): Solution {
  const { point, kernel } = state.equalities;
  const k = kernel.length;
  const inequalities = state.rows.flatMap((row, i) =>
    row.relation === "ge" ? [i] : [],
  );
  const vectors = inequalities.map((i) => cells(state, state.rows[i]!));
  const objective = [
    ...kernel.map(() => zero),
    ...targets.map(({ weight }) => ratio(weight)),
  ];
  const result = solveLp(
    lpRows(state, targets, vectors, inequalities),
    k + targets.length,
    objective,
  );
  if (result.status === "unbounded")
    throw new Error("Internal placement error: unbounded objective");
  if (result.status === "infeasible")
    return {
      kind: "contradiction",
      explanation: explainBounds(
        state,
        inequalities,
        vectors,
        result.weights.slice(0, inequalities.length),
      ),
    };
  const t = result.point.slice(0, k);
  return {
    kind: "point",
    point: point.map((p, i) =>
      kernel.reduce((x, n, j) => add(x, multiply(n[i]!, t[j]!)), p),
    ),
  };
}

/** Bound weights λ stay; v = Σ λ g lies in the row space of the equalities,
 * so −vᵀmᵢ on each accepted equality completes the combination. */
function explainBounds(
  state: PlacementState,
  inequalities: readonly number[],
  vectors: readonly Rational[][],
  weights: readonly Rational[],
): Explanation {
  const v = vectors.reduce(
    (sum, g, i) => sum.map((x, c) => add(x, multiply(weights[i]!, g[c]!))),
    state.coordinates.map(() => zero),
  );
  const { rows, duals } = state.equalities;
  return [
    ...inequalities.map((i, n) => ({
      row: state.rows[i]!.id,
      weight: weights[n]!,
    })),
    ...rows.map((row, i) => ({
      row: state.rows[row.id]!.id,
      weight: negate(dot(v, duals[i]!)),
    })),
  ].filter(({ weight }) => weight.numerator !== 0n);
}
