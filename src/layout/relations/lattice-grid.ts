import { emptyState, insertRow } from "../math/affine-state.js";
import { integerLattice } from "./integer-lattice.js";
import type { IntegerLattice } from "./integer-lattice.js";
import { add, multiply, ratio } from "../math/rational.js";
import type { Rational } from "../math/rational.js";
import type { LinearRelation } from "../math/linear.js";
import type { MixedGraph } from "./mixed-rows.js";
import { nearbyIntegers, searchGrid } from "./grid-search.js";
import type { GridConstraint } from "./grid-search.js";
import { checkMixedFeasible } from "./check-mixed-feasible.js";
import { checkMixedGrid } from "./check-mixed-grid.js";

/** Solve U z = x - x0 exactly; the integer kernel columns are independent. */
function coordinates(
  lattice: IntegerLattice,
  point: Rational[],
): Rational[] | null {
  let state = emptyState(lattice.basis.length);
  for (let i = 0; i < point.length; i++) {
    const result = insertRow(state, {
      id: i,
      cells: lattice.basis.map((column) => ratio(column[i])),
      constant: add(point[i], ratio(-lattice.point[i])),
    });
    if (result.kind === "contradictory") return null;
    state = result.state;
  }
  return state.kernel.length === 0 ? [...state.point] : null;
}

function bounds(graph: MixedGraph, lattice: IntegerLattice): GridConstraint[] {
  const origin = [0n, ...lattice.point];
  return graph.edges.map(({ from, to, weight }) => ({
    terms: lattice.basis.map((column, j) => [
      j + 1,
      (to ? column[to - 1] : 0n) - (from ? column[from - 1] : 0n),
    ]),
    constant: BigInt(weight) - origin[to] + origin[from],
    equality: false,
  }));
}

function lift(lattice: IntegerLattice, point: Rational[]): Rational[] {
  return lattice.point.map((value, i) =>
    point.reduce(
      (sum, z, j) => add(sum, multiply(ratio(lattice.basis[j][i]), z)),
      ratio(value),
    ),
  );
}

/** Round a checked rational point in integer-kernel coordinates. Try floor/ceil
 * first, then floor-1 through ceil+1, sharing maxNodes across both searches.
 * Each returned candidate is checked on source rows. Null is only undecided;
 * grid contradictions are handled separately by their certificate checker.
 */
export function latticeMixedGrid(
  graph: MixedGraph,
  rows: LinearRelation[],
  point: Rational[],
  maxNodes: number,
): Rational[] | null {
  if (!Number.isSafeInteger(maxNodes) || maxNodes < 0)
    throw new RangeError(
      "Mixed grid node budget must be a nonnegative safe integer",
    );
  if (!checkMixedFeasible(graph, rows, point)) return null;
  if (checkMixedGrid(graph, rows, point)) return point;
  const lattice = integerLattice(graph.variables, rows);
  if (lattice.status !== "feasible") return null;
  const seed = coordinates(lattice, point);
  if (!seed) return null;
  const domains = nearbyIntegers(seed);
  const input = bounds(graph, lattice);
  const budget = { remaining: maxNodes };
  for (const choices of [
    domains.map((d) => d.slice(0, d.length - 2)),
    domains,
  ]) {
    const found = searchGrid(choices, input, budget);
    if (!found) continue;
    const candidate = lift(lattice, found);
    if (checkMixedGrid(graph, rows, candidate)) return candidate;
  }
  return null;
}
