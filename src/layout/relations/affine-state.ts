/**
 * Exact affine state of equality rows, updated one row at a time in exact
 * rational arithmetic: a kernel-and-dual update that pivots one kernel column
 * out per new row. This is not the author's orthogonal-normal insertion;
 * the two were compared on the solver's workload in
 * docs/evidence/solver-state/insertion-and-grid.md. The solutions
 * of the accepted rows are x = p + N t. Each accepted row i also keeps a dual
 * vector m_i with a_jᵀ m_i = δ_ij and a_jᵀ N = 0, so a row that adds no
 * direction (aᵀN = 0) is the combination Σ (aᵀ m_i) a_i of accepted rows.
 * That combination is the certificate for a redundant or a contradictory row.
 * States are never mutated: an older state is the snapshot to withdraw to.
 */
import { add, zero, one } from "./rational.js";
import {
  exactOperations,
  type RationalOperations,
} from "./rational-operations.js";
import type { Rational } from "./rational.js";
import { integer } from "./linear.js";
import type { LinearRelation } from "./linear.js";

type Vector = readonly Rational[];

/** One equality aᵀx = constant over a fixed list of variables. */
export interface EqualityRow {
  id: number;
  cells: Vector;
  constant: Rational;
}

export interface AffineState {
  /** A solution p of every accepted row. */
  readonly point: Vector;
  /** Columns of N: a basis of the directions the accepted rows leave free. */
  readonly kernel: readonly Vector[];
  /** Accepted (independent) rows, in insertion order. */
  readonly rows: readonly EqualityRow[];
  /** Dual vector m_i of each accepted row, in the same order. */
  readonly duals: readonly Vector[];
}

/** Weights of accepted rows, by row id; zero weights are left out. */
export type Combination = { row: number; weight: Rational }[];

export type Insertion =
  | { kind: "new"; state: AffineState }
  | { kind: "redundant"; state: AffineState; combination: Combination }
  | { kind: "contradictory"; combination: Combination; residual: Rational };

type StateInsertion =
  | Exclude<Insertion, { kind: "redundant" }>
  | { kind: "redundant"; state: AffineState };

const dot = ({ add, multiply }: RationalOperations, a: Vector, b: Vector) =>
  a.reduce((sum, value, i) => add(sum, multiply(value, b[i])), zero);

/** a − factor · b */
const minus = (
  { add, multiply, negate }: RationalOperations,
  a: Vector,
  factor: Rational,
  b: Vector,
) =>
  factor.numerator === 0n
    ? a
    : a.map((value, i) => add(value, negate(multiply(factor, b[i]))));

const scale = ({ multiply }: RationalOperations, a: Vector, factor: Rational) =>
  a.map((value) => multiply(value, factor));

/** No rows over `size` variables: p = 0 and N = I. */
export function emptyState(size: number): AffineState {
  return {
    point: Array.from({ length: size }, () => zero),
    kernel: Array.from({ length: size }, (_, j) =>
      Array.from({ length: size }, (_, i) => (i === j ? one : zero)),
    ),
    rows: [],
    duals: [],
  };
}

function dependent(
  state: AffineState,
  row: EqualityRow,
  residual: Rational,
  op: RationalOperations,
  redundantProof?: "omit-redundancy-proof",
): Insertion | StateInsertion {
  const redundant = residual.numerator === 0n;
  if (redundant && redundantProof === "omit-redundancy-proof")
    return { kind: "redundant", state };
  const combination = state.rows.flatMap((accepted, i) => {
    const weight = dot(op, row.cells, state.duals[i]);
    return weight.numerator === 0n ? [] : [{ row: accepted.id, weight }];
  });
  return redundant
    ? { kind: "redundant", state, combination }
    : { kind: "contradictory", combination, residual };
}

/** Insert one row: q = aᵀN, ρ = β − aᵀp. Contradictions always carry a proof. */
export function insertRow(
  state: AffineState,
  row: EqualityRow,
  op?: RationalOperations,
): Insertion;
export function insertRow(
  state: AffineState,
  row: EqualityRow,
  op: RationalOperations,
  redundantProof: "omit-redundancy-proof",
): StateInsertion;
export function insertRow(
  state: AffineState,
  row: EqualityRow,
  op: RationalOperations = exactOperations,
  redundantProof?: "omit-redundancy-proof",
): Insertion | StateInsertion {
  const { add, divide, negate } = op;
  if (row.cells.length !== state.point.length)
    throw new RangeError("Equality row has the wrong number of variables");
  const q = state.kernel.map((direction) => dot(op, row.cells, direction));
  const residual = add(row.constant, negate(dot(op, row.cells, state.point)));
  const j = q.findIndex((value) => value.numerator !== 0n);
  if (j < 0) return dependent(state, row, residual, op, redundantProof);
  const pivot = state.kernel[j];
  const dual = scale(op, pivot, divide(one, q[j]));
  return {
    kind: "new",
    state: {
      point: minus(op, state.point, negate(residual), dual),
      kernel: state.kernel.flatMap((direction, i) =>
        i === j ? [] : [minus(op, direction, q[i], dual)],
      ),
      rows: [...state.rows, row],
      duals: [
        ...state.duals.map((m) => minus(op, m, dot(op, row.cells, m), dual)),
        dual,
      ],
    },
  };
}

/** Dense rows over `variables`, with each relation's index as its id. */
export function equalityRows(
  variables: readonly string[],
  relations: readonly LinearRelation[],
): EqualityRow[] {
  const index = new Map(variables.map((id, i) => [id, i]));
  return relations.map((relation, id) => {
    const cells = variables.map(() => zero);
    for (const { variable, coefficient } of relation.terms) {
      const i = index.get(variable);
      if (i === undefined)
        throw new Error(`Unknown linear variable: ${variable}`);
      cells[i] = add(cells[i], integer(coefficient));
    }
    return { id, cells, constant: integer(relation.constant) };
  });
}

/**
 * A coordinate fixed by the equalities alone: every free direction leaves it
 * unchanged. Then x_c = p_c, and e_c = Σ m_i[c] a_i over the accepted rows,
 * so the same weights applied to the constants give the value: the
 * certificate. Null when some direction moves the coordinate.
 */
export function fixedByEqualities(
  state: AffineState,
  column: number,
): { value: Rational; combination: Combination } | null {
  if (state.kernel.some((direction) => direction[column].numerator !== 0n))
    return null;
  return {
    value: state.point[column],
    combination: state.rows.flatMap((row, i) => {
      const weight = state.duals[i][column];
      return weight.numerator === 0n ? [] : [{ row: row.id, weight }];
    }),
  };
}
