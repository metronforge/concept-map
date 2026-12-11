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

/** Weights of original rows whose combination reads 0 >= positive (or
 * 0 = positive when only equalities take part). Inequality weights are >= 0. */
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

/** Dense coefficients of a row over the state's coordinates. */
export function cells(state: PlacementState, row: PlacementRow): Rational[] {
  const result = state.coordinates.map(() => zero);
  for (const [coordinate, weight] of row.terms) {
    const i = state.coordinates.indexOf(coordinate);
    if (i < 0) throw new Error(`Unknown placement coordinate ${coordinate}`);
    result[i] = add(result[i]!, ratio(weight));
  }
  return result;
}

export const dot = (a: readonly Rational[], b: readonly Rational[]) =>
  a.reduce((sum, v, i) => add(sum, multiply(v, b[i]!)), zero);

/** Σ w aᵢ − a = 0 and Σ w βᵢ − β = −ρ: scaled so the right side is > 0. */
function unequal(
  rows: readonly PlacementRow[],
  row: PlacementRow,
  step: Extract<ReturnType<typeof insertRow>, { kind: "contradictory" }>,
): Explanation {
  const s = step.residual.numerator > 0n ? ratio(-1n) : ratio(1n);
  return [
    ...step.combination.map(({ row: i, weight }) => ({
      row: rows[i]!.id,
      weight: multiply(s, weight),
    })),
    { row: row.id, weight: negate(s) },
  ];
}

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
      return { kind: "contradiction", explanation: unequal(rows, row, step) };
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
