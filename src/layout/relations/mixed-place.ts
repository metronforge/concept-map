import type { Rational } from "./rational.js";
import type { LinearRelation } from "./linear.js";
import type { MixedGraph } from "./mixed-rows.js";
import type { MixedResult } from "./mixed-result.js";
import { projectMixedFeasible } from "./mixed-feasible.js";
import { projectMixedContradiction } from "./mixed-contradiction.js";
import { checkMixedContradiction } from "./check-mixed-contradiction.js";
import { classifyMixed } from "./mixed-classify.js";
import { latticeMixedGrid } from "./lattice-grid.js";
import { nearbyMixedGrid } from "./mixed-grid.js";
import { gridContradiction } from "./grid-contradiction.js";
import type { GridContradiction } from "./grid-contradiction.js";

type Contradictory = Extract<MixedResult, { status: "contradictory" }>;
export type MixedPlacement =
  Contradictory | GridContradiction | { status: "feasible"; point: Rational[] };

/** Placement needs one checked grid point, not a classification of the
 * whole set. The first rational feasible point is tried on the grid before
 * any uniqueness or variation search, so exhausting those searches no longer
 * loses a usable point. Only when no grid point lies near it does the full
 * classification supply other seeds. Null means no checked conclusion; it is
 * never a contradiction. */
export function placeMixed(
  graph: MixedGraph,
  rows: LinearRelation[],
  maxRows: number,
  maxNodes: number,
): MixedPlacement | null {
  const feasible = projectMixedFeasible(graph, rows, maxRows);
  if (feasible === null) {
    const proof = projectMixedContradiction(graph, rows, maxRows);
    return proof && checkMixedContradiction(graph, rows, proof)
      ? { status: "contradictory", proof }
      : gridContradiction(graph.variables, rows);
  }
  const first =
    latticeMixedGrid(graph, rows, feasible, maxNodes) ??
    nearbyMixedGrid(graph, rows, feasible, maxNodes);
  if (first) return { status: "feasible", point: first };
  const conflict = gridContradiction(graph.variables, rows);
  if (conflict) return conflict;
  const result = classifyMixed(graph, rows, maxRows);
  if (!result || result.status === "contradictory") return null;
  const seeds = result.status === "determined" ? [result.point] : result.values;
  for (const seed of seeds) {
    const point =
      latticeMixedGrid(graph, rows, seed, maxNodes) ??
      nearbyMixedGrid(graph, rows, seed, maxNodes);
    if (point) return { status: "feasible", point };
  }
  return null;
}
