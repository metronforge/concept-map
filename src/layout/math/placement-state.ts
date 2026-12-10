/**
 * One placement state per axis (ADR 0032, ADR 0034). Equality rows live in the
 * affine state x = p + N t; inequality rows are kept with their source and
 * enter only when a point is found. Hint groups are inserted as a stack:
 * states are immutable, so the state before a group is the state after its
 * withdrawal. Coordinates and bounds are in grid ticks.
 *
 * Every operation reads this one state. Nothing here knows hints, engines or
 * drawings: callers translate hints into rows and read points back.
 */
import {
  add,
  multiply,
  negate,
  ratio,
  zero,
  type Rational,
} from "./rational.js";
import {
  emptyState,
  insertRow,
  type AffineState,
  type EqualityRow,
} from "./affine-state.js";
import { solveLp, type LpRow } from "./exact-simplex.js";

export type Strength = "required" | "preferred";

/** terms·x = bound, or terms·x >= bound, in ticks. */
export interface PlacementRow {
  readonly id: string;
  readonly relation: "eq" | "ge";
  readonly terms: readonly (readonly [coordinate: string, weight: bigint])[];
  readonly bound: bigint;
}

export interface RowGroup {
  readonly id: string;
  readonly strength: Strength;
  readonly rows: readonly PlacementRow[];
}

/** Weights of original rows whose combination is 0 >= positive, or 0 = nonzero. */
export type Explanation = readonly {
  readonly row: string;
  readonly weight: Rational;
}[];

export interface PlacementState {
  readonly coordinates: readonly string[];
  readonly groups: readonly RowGroup[];
  /** Every accepted row; an equality's index here is its id in `equalities`. */
  readonly rows: readonly PlacementRow[];
  readonly equalities: AffineState;
}

/** Status of each row of a group: what it added to the state. */
export type RowStatus = "new" | "redundant" | "inequality";

export type Insertion =
  | {
      readonly kind: "accepted";
      readonly state: PlacementState;
      readonly statuses: readonly RowStatus[];
    }
  | { readonly kind: "contradiction"; readonly explanation: Explanation };

export type Solution =
  | { readonly kind: "point"; readonly point: readonly Rational[] }
  | { readonly kind: "contradiction"; readonly explanation: Explanation };

/** Pulls coordinate `coordinate` towards `target` ticks with this weight. */
export interface Target {
  readonly coordinate: string;
  readonly target: bigint;
  readonly weight: bigint;
}

export function createPlacementState(
  coordinates: readonly string[],
): PlacementState {
  if (new Set(coordinates).size !== coordinates.length)
    throw new Error("Duplicate placement coordinate");
  return {
    coordinates: [...coordinates],
    groups: [],
    rows: [],
    equalities: emptyState(coordinates.length),
  };
}

function cells(state: PlacementState, row: PlacementRow): Rational[] {
  const result = state.coordinates.map(() => zero);
  for (const [coordinate, weight] of row.terms) {
    const i = state.coordinates.indexOf(coordinate);
    if (i < 0) throw new Error(`Unknown placement coordinate ${coordinate}`);
    result[i] = add(result[i]!, ratio(weight));
  }
  return result;
}

const dot = (a: readonly Rational[], b: readonly Rational[]) =>
  a.reduce((sum, v, i) => add(sum, multiply(v, b[i]!)), zero);

/** Insert a whole group or nothing. A contradiction among equalities is found
 * here; one that needs inequalities is found by `solve`. */
export function insertGroup(state: PlacementState, group: RowGroup): Insertion {
  let equalities = state.equalities;
  const rows = [...state.rows];
  const statuses: RowStatus[] = [];
  for (const row of group.rows) {
    const id = rows.length;
    rows.push(row);
    if (row.relation === "ge") {
      cells(state, row);
      statuses.push("inequality");
      continue;
    }
    const equality: EqualityRow = {
      id,
      cells: cells(state, row),
      constant: ratio(row.bound),
    };
    const step = insertRow(equalities, equality);
    if (step.kind === "contradictory")
      return {
        kind: "contradiction",
        explanation: [
          ...step.combination.map(({ row: i, weight }) => ({
            row: rows[i]!.id,
            weight,
          })),
          { row: row.id, weight: ratio(-1n) },
        ],
      };
    equalities = step.state;
    statuses.push(step.kind);
  }
  return {
    kind: "accepted",
    state: {
      coordinates: state.coordinates,
      groups: [...state.groups, group],
      rows,
      equalities,
    },
    statuses,
  };
}

/** A point of every row that minimises Σ weight·|x − target|, or the rows
 * that contradict each other. Works in the free parameters t only. */
export function solve(
  state: PlacementState,
  targets: readonly Target[] = [],
): Solution {
  const { point, kernel } = state.equalities;
  const k = kernel.length;
  const width = k + targets.length;
  const inequalities = state.rows.flatMap((row, i) =>
    row.relation === "ge" ? [i] : [],
  );
  const vectors = inequalities.map((i) => cells(state, state.rows[i]!));
  const inT = (g: readonly Rational[]) => kernel.map((n) => dot(g, n));
  const lp = (t: Rational[], u: number, bound: Rational): LpRow => {
    const row = Array.from({ length: width }, () => zero);
    t.forEach((v, j) => (row[j] = v));
    if (u >= 0) row[k + u] = ratio(1n);
    return { cells: row, bound };
  };
  const bounds = vectors.map((g, n) =>
    lp(
      inT(g),
      -1,
      add(ratio(state.rows[inequalities[n]!]!.bound), negate(dot(g, point))),
    ),
  );
  const pulls = targets.flatMap(({ coordinate, target }, u) => {
    const c = state.coordinates.indexOf(coordinate);
    if (c < 0) throw new Error(`Unknown placement coordinate ${coordinate}`);
    const at = add(point[c]!, ratio(-target));
    const slope = kernel.map((n) => n[c]!);
    // u >= ±(x − target): u − slope·t >= at and u + slope·t >= −at.
    return [lp(slope.map(negate), u, at), lp(slope, u, negate(at))];
  });
  const objective = [
    ...kernel.map(() => zero),
    ...targets.map(({ weight }) => ratio(weight)),
  ];
  const result = solveLp([...bounds, ...pulls], width, objective);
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

/** Round once to whole ticks; the caller checks the rounded point. */
export function quantize(point: readonly Rational[]): bigint[] {
  return point.map(({ numerator, denominator }) => {
    const twice = 2n * numerator + denominator;
    const floor = twice / (2n * denominator);
    return twice < 0n && twice % (2n * denominator) !== 0n ? floor - 1n : floor;
  });
}

/** Whether whole-tick coordinates satisfy every row of the state exactly. */
export function satisfies(
  state: PlacementState,
  ticks: readonly bigint[],
): boolean {
  return state.rows.every((row) => {
    let value = 0n;
    for (const [coordinate, weight] of row.terms)
      value += weight * ticks[state.coordinates.indexOf(coordinate)]!;
    return row.relation === "eq" ? value === row.bound : value >= row.bound;
  });
}
