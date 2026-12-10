/**
 * Mixed systems (difference bounds and equality rows) solved by the exact
 * simplex in the free parameters of the equalities, x = p + N t. Each bound
 * g·x >= w becomes (gᵀN)·t >= w − gᵀp; an L1 term w·|ℓ·x − o| adds u with
 * u >= ±(ℓ·x − o) and cost w·u. A Farkas vector over the bounds maps back to
 * the original rows through the dual vectors of the state. Not connected to
 * placement; callers check every result with the independent checkers.
 */
import { add, multiply, negate, one, ratio, zero } from "../math/rational.js";
import type { Rational } from "../math/rational.js";
import type { LinearRelation } from "../math/linear.js";
import type { MixedFarkasWitness, MixedGraph } from "./mixed-rows.js";
import { emptyState, equalityRows, insertRow } from "../math/affine-state.js";
import type { AffineState } from "../math/affine-state.js";
import { dot, edgeVectors, witnessOnRows } from "./affine-rows.js";
import { solveLp } from "../math/exact-simplex.js";
import type { LpRow } from "../math/exact-simplex.js";

/** weight · |cells·x − offset|, with weight >= 0. */
export interface L1Term {
  cells: readonly Rational[];
  offset: Rational;
  weight: Rational;
}

export type SimplexOutcome =
  | { status: "feasible"; point: Rational[]; value: Rational }
  | { status: "contradictory"; proof: MixedFarkasWitness };

type Built = { state: AffineState } | { proof: MixedFarkasWitness };

/** The state of the equalities, or their own contradiction on the rows. */
function build(graph: MixedGraph, rows: LinearRelation[]): Built {
  let state = emptyState(graph.variables.length);
  for (const row of equalityRows(graph.variables, rows)) {
    const step = insertRow(state, row);
    if (step.kind !== "contradictory") {
      state = step.state;
      continue;
    }
    // Σ y a − a_row = 0 and Σ y β − β_row = −ρ: scale so the right side is > 0.
    const s = step.residual.numerator > 0n ? negate(one) : one;
    const equalities = rows.map(() => zero);
    for (const { row: id, weight } of step.combination)
      equalities[id] = multiply(s, weight);
    equalities[row.id] = negate(s);
    return { proof: { bounds: graph.edges.map(() => zero), equalities } };
  }
  return { state };
}

function lpRows(
  graph: MixedGraph,
  state: AffineState,
  vectors: Rational[][],
  terms: readonly L1Term[],
): LpRow[] {
  const k = state.kernel.length;
  const width = k + terms.length;
  const row = (t: Rational[], u: number, sign: Rational, bound: Rational) => {
    const cells = Array.from({ length: width }, () => zero);
    t.forEach((v, j) => (cells[j] = v));
    if (u >= 0) cells[k + u] = sign;
    return { cells, bound };
  };
  const inT = (g: readonly Rational[]) => state.kernel.map((n) => dot(g, n));
  const bounds = vectors.map((g, i) =>
    row(
      inT(g),
      -1,
      one,
      add(ratio(BigInt(graph.edges[i].weight)), negate(dot(g, state.point))),
    ),
  );
  const l1 = terms.flatMap(({ cells, offset }, u) => {
    const at = add(dot(cells, state.point), negate(offset));
    const slope = inT(cells);
    return [row(slope.map(negate), u, one, at), row(slope, u, one, negate(at))];
  });
  return [...bounds, ...l1];
}

/** A feasible point minimising the L1 terms (any point without terms), or a
 * Farkas certificate on the original rows. */
export function simplexMixed(
  graph: MixedGraph,
  rows: LinearRelation[],
  terms: readonly L1Term[] = [],
): SimplexOutcome {
  const built = build(graph, rows);
  if ("proof" in built) return { status: "contradictory", proof: built.proof };
  const { state } = built;
  const vectors = edgeVectors(graph);
  const k = state.kernel.length;
  const objective = [
    ...state.kernel.map(() => zero),
    ...terms.map((term) => term.weight),
  ];
  const result = solveLp(
    lpRows(graph, state, vectors, terms),
    k + terms.length,
    objective,
  );
  if (result.status === "unbounded")
    throw new Error("Internal simplex error: unbounded L1 objective");
  if (result.status === "infeasible") {
    const weights = result.weights.slice(0, graph.edges.length);
    return {
      status: "contradictory",
      proof: witnessOnRows(weights, vectors, state, rows.length),
    };
  }
  const t = result.point.slice(0, k);
  const point = state.point.map((p, i) =>
    state.kernel.reduce((x, n, j) => add(x, multiply(n[i], t[j])), p),
  );
  return { status: "feasible", point, value: result.value };
}
