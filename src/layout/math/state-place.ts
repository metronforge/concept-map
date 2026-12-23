/**
 * Place one axis model through the placement state (ADR 0034): the bounds and
 * equalities of the model become rows, the engine drawing becomes the L1
 * target, and the state returns one point or the rows that contradict each
 * other. A fractional optimum is rounded one coordinate at a time.
 */
import { ratio, type Rational } from "./rational.js";
import type { LinearRelation } from "./linear.js";
import {
  createPlacementState,
  insertGroup,
  type Target,
} from "./placement-state.js";
import { solve } from "./placement-solve.js";
import { minimalExplanation } from "./placement-explanation.js";
import type { MixedFarkasWitness, MixedGraph } from "./mixed-rows.js";
import { heldRows, stateRows, witness } from "./state-rows.js";
import type { GridContradiction } from "./grid-contradiction.js";
import type { MixedResult } from "./mixed-result.js";
import { checkMixedContradiction } from "./check-mixed-contradiction.js";
import { gridContradiction } from "./grid-contradiction.js";
import { round } from "./state-round.js";
import { latticeMixedGrid } from "./lattice-grid.js";
import { nearbyMixedGrid } from "./mixed-grid.js";
import { branchGrid } from "./branch-grid.js";
import { integerLattice } from "./integer-lattice.js";
import { checkMixedGrid } from "./check-mixed-grid.js";
import { isFar, placeWithSlack } from "./slack-place.js";

type Contradictory = Extract<MixedResult, { status: "contradictory" }>;
export type MixedPlacement =
  Contradictory | GridContradiction | { status: "feasible"; point: Rational[] };

const ORIGIN_ROW = "origin";

/** The rows that contradict each other with none to spare, as a checked
 * witness, or undefined when the rows have a rational point. Used to explain
 * a refusal; it never places. */
export function explainInState(
  graph: MixedGraph,
  rows: LinearRelation[],
): MixedFarkasWitness | undefined {
  const all = stateRows(graph, rows);
  const inserted = insertGroup(createPlacementState(graph.variables), {
    id: ORIGIN_ROW,
    strength: "required",
    rows: all,
  });
  const solution =
    inserted.kind === "accepted" ? solve(inserted.state) : inserted;
  if (solution.kind !== "contradiction") return undefined;
  const explanation = minimalExplanation(
    graph.variables,
    all,
    solution.explanation,
  );
  const proof = witness(graph, rows, explanation);
  return checkMixedContradiction(graph, rows, proof) ? proof : undefined;
}

/** One point nearest the targets, on the grid, or a checked contradiction.
 * Rounding does not move steady coordinates that the rational point kept.
 * Null when neither a grid point nor a checked explanation was found. */
export function placeInState(
  graph: MixedGraph,
  rows: LinearRelation[],
  targets: readonly Target[],
  steady: ReadonlySet<string>,
  maxNodes: number,
): MixedPlacement | null {
  const start = createPlacementState(graph.variables);
  const inserted = insertGroup(start, {
    id: ORIGIN_ROW,
    strength: "required",
    rows: stateRows(graph, rows),
  });
  const solution =
    inserted.kind === "accepted" ? solve(inserted.state, targets) : inserted;
  if (solution.kind === "contradiction") {
    const explanation = minimalExplanation(
      graph.variables,
      stateRows(graph, rows),
      solution.explanation,
    );
    const proof = witness(graph, rows, explanation);
    return checkMixedContradiction(graph, rows, proof)
      ? { status: "contradictory", proof }
      : null;
  }
  if (inserted.kind !== "accepted") return null;
  const rounded = round(inserted.state, solution.point, targets, steady);
  if (rounded)
    return { status: "feasible", point: rounded.map((t) => ratio(t)) };
  return gridPlacement(graph, rows, targets, steady, solution.point, maxNodes);
}

/** After rounding failed: a point on the lattice of the equalities, or one
 * within the slack of its rows when the lattice only has a point far away. */
function gridPlacement(
  graph: MixedGraph,
  rows: LinearRelation[],
  targets: readonly Target[],
  steady: ReadonlySet<string>,
  optimum: readonly Rational[],
  maxNodes: number,
): MixedPlacement | null {
  const held = heldRows(graph, optimum, targets, steady);
  const all = [...rows, ...held];
  const seed = [...optimum];
  const grid =
    latticeMixedGrid(graph, all, seed, maxNodes) ??
    nearbyMixedGrid(graph, all, seed, maxNodes);
  const exact: MixedPlacement | null = grid
    ? { status: "feasible", point: grid }
    : branchPlacement(graph, rows, targets, held);
  if (exact?.status !== "feasible" || !isFar(exact.point, optimum))
    return exact;
  const placed = stateRows(graph, all);
  const near = placeWithSlack(graph.variables, placed, all, targets);
  return { status: "feasible", point: near ?? exact.point };
}

/** Branch and bound over the lattice of the equalities, after rounding and
 * the lattice neighbourhood found no grid point: a checked whole-tick point,
 * a checked grid contradiction, or null. */
function branchPlacement(
  graph: MixedGraph,
  rows: LinearRelation[],
  targets: readonly Target[],
  held: readonly LinearRelation[],
): MixedPlacement | null {
  const lattice = integerLattice(graph.variables, rows);
  const branched =
    lattice.status === "feasible"
      ? branchGrid(
          graph.variables,
          stateRows(graph, rows),
          lattice,
          targets,
          held.map((row, i) => ({
            id: `held${i}`,
            relation: "eq",
            terms: [[row.terms[0]!.variable, 1n]],
            bound: BigInt(row.constant),
          })),
        )
      : undefined;
  return branched && checkMixedGrid(graph, rows, branched)
    ? { status: "feasible", point: branched }
    : gridContradiction(graph.variables, rows);
}
