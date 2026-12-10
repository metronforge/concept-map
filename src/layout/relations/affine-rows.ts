/**
 * Bound rows of a mixed graph as vectors over its variables, and the map of a
 * Farkas vector found in the free parameters of an affine state back onto the
 * original rows. Shared by the searches that work in those parameters.
 */
import { add, multiply, negate, one, zero } from "../math/rational.js";
import type { Rational } from "../math/rational.js";
import type { AffineState } from "../math/affine-state.js";
import type { MixedFarkasWitness, MixedGraph } from "./mixed-rows.js";

export const dot = (a: readonly Rational[], b: readonly Rational[]) =>
  a.reduce((sum, v, i) => add(sum, multiply(v, b[i])), zero);

/** Row g of each bound x_to − x_from >= weight; vertex 0 is the origin. */
export function edgeVectors(graph: MixedGraph): Rational[][] {
  return graph.edges.map(({ from, to }) => {
    const g = graph.variables.map(() => zero);
    if (to) g[to - 1] = one;
    if (from) g[from - 1] = negate(one);
    return g;
  });
}

/** Bound weights λ stay; v = Σ λ g lies in the row space: −vᵀm_i per row. */
export function witnessOnRows(
  weights: Rational[],
  vectors: Rational[][],
  state: AffineState,
  rowCount: number,
): MixedFarkasWitness {
  const v = vectors.reduce(
    (sum, g, i) => sum.map((x, c) => add(x, multiply(weights[i], g[c]))),
    state.point.map(() => zero),
  );
  const equalities = Array.from({ length: rowCount }, () => zero);
  state.rows.forEach(
    (row, i) => (equalities[row.id] = negate(dot(v, state.duals[i]))),
  );
  return { bounds: weights, equalities };
}
