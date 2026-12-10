import { add, multiply, negate, one, ratio, zero } from "../math/rational.js";
import type { Rational } from "../math/rational.js";
import type { LinearRelation } from "../math/linear.js";
import type { MixedGraph, MixedFarkasWitness, MixedRow } from "./mixed-rows.js";
import { compact, leastPairs, project } from "./mixed-projection.js";
import { checkMixedFeasible } from "./check-mixed-feasible.js";
import { projectMixedContradiction } from "./mixed-contradiction.js";
import { emptyState, equalityRows, insertRow } from "../math/affine-state.js";
import { dot, edgeVectors, witnessOnRows } from "./affine-rows.js";
import type { AffineState } from "../math/affine-state.js";

function cone(
  graph: MixedGraph,
  point: Rational[],
  coordinate: number,
  sign: number,
): MixedGraph {
  const values = [zero, ...point];
  const edges = graph.edges
    .filter(({ from, to, weight }) => {
      const gap = add(values[to], negate(values[from]));
      return gap.numerator === BigInt(weight) * gap.denominator;
    })
    .map((edge) => ({ ...edge, weight: 0 }));
  edges.push({
    from: sign === 1 ? 0 : coordinate + 1,
    to: sign === 1 ? coordinate + 1 : 0,
    weight: 1,
  });
  return { variables: graph.variables, edges };
}

function affine(graph: MixedGraph, rows: LinearRelation[]): AffineState {
  let state = emptyState(graph.variables.length);
  for (const row of equalityRows(graph.variables, rows)) {
    const step = insertRow(state, row);
    if (step.kind !== "contradictory") state = step.state;
  }
  return state;
}

function inParameters(
  cone: MixedGraph,
  state: AffineState,
  rowCount: number,
  maxRows: number,
): MixedFarkasWitness | null {
  const vectors = edgeVectors(cone);
  const count = vectors.length;
  let pending: MixedRow[] = vectors.map((g, i) => ({
    cells: [
      ...state.kernel.map((n) => dot(g, n)),
      ratio(BigInt(cone.edges[i].weight)),
    ],
    weights: Array.from({ length: count }, (_, k) => (k === i ? one : zero)),
  }));
  let remaining = maxRows - count;
  for (let dimension = state.kernel.length; remaining >= 0; dimension--) {
    const { rows, conflict } = compact(pending);
    if (conflict)
      return witnessOnRows(conflict.weights, vectors, state, rowCount);
    if (dimension === 0 || rows.length === 0) return null;
    const next = project(rows, leastPairs(rows, dimension), remaining);
    if (!next) return null;
    remaining -= next.length;
    pending = next;
  }
  return null;
}

function fixedInParameters(
  graph: MixedGraph,
  rows: LinearRelation[],
  point: Rational[],
  coordinate: number,
  maxRows: number,
): MixedFarkasWitness[] | null {
  const state = affine(graph, rows);
  const proof: MixedFarkasWitness[] = [];
  for (const sign of [1, -1]) {
    const signed = cone(graph, point, coordinate, sign);
    const found = inParameters(signed, state, rows.length, maxRows);
    if (!found) return null;
    proof.push(found);
  }
  return proof;
}

/** Prove one rational coordinate fixed at a feasible point using two signed
 * tight-cone Farkas vectors. maxRows applies separately to each signed search;
 * at most twice that many input/projected rows are generated. It does not
 * bound rational bit size, input width, checking cost or wall time. Null means
 * no proof (including exhaustion), never motion or a whole-system status.
 */
export function projectMixedFixed(
  graph: MixedGraph,
  rows: LinearRelation[],
  point: Rational[],
  coordinate: number,
  maxRows: number,
): MixedFarkasWitness[] | null {
  if (!Number.isSafeInteger(maxRows) || maxRows < 0)
    throw new RangeError(
      "Mixed projection row budget must be a nonnegative safe integer",
    );
  if (
    !Number.isInteger(coordinate) ||
    coordinate < 0 ||
    coordinate >= graph.variables.length ||
    !checkMixedFeasible(graph, rows, point)
  )
    return null;
  const exact = fixedInParameters(graph, rows, point, coordinate, maxRows);
  if (exact) return exact;
  const homogeneous = rows.map((row) => ({ ...row, constant: 0 }));
  const proof: MixedFarkasWitness[] = [];
  for (const sign of [1, -1]) {
    const result = projectMixedContradiction(
      cone(graph, point, coordinate, sign),
      homogeneous,
      maxRows,
    );
    if (!result) return null;
    proof.push(result);
  }
  return proof;
}
