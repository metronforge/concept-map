/**
 * Place one axis model through the placement state (ADR 0034): the bounds and
 * equalities of the model become rows, the engine drawing becomes the L1
 * target, and the state returns one point or the rows that contradict each
 * other. A fractional optimum is rounded one coordinate at a time.
 */
import { ratio, zero, type Rational } from "./rational.js";
import type { LinearRelation } from "./linear.js";
import {
  createPlacementState,
  insertGroup,
  type Explanation,
  type PlacementRow,
  type Target,
} from "./placement-state.js";
import { solve } from "./placement-solve.js";
import { minimalExplanation } from "./placement-explanation.js";
import type { MixedFarkasWitness, MixedGraph } from "./mixed-rows.js";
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

type Contradictory = Extract<MixedResult, { status: "contradictory" }>;
export type MixedPlacement =
  Contradictory | GridContradiction | { status: "feasible"; point: Rational[] };

const ORIGIN_ROW = "origin";

function stateRows(graph: MixedGraph, rows: readonly LinearRelation[]) {
  const name = (vertex: number) => graph.variables[vertex - 1]!;
  const bounds = graph.edges.map<PlacementRow>(({ from, to, weight }, i) => ({
    id: `b${i}`,
    relation: "ge",
    terms: [
      ...(to ? [[name(to), 1n] as const] : []),
      ...(from ? [[name(from), -1n] as const] : []),
    ],
    bound: BigInt(weight),
  }));
  const equalities = rows.map<PlacementRow>((row, i) => ({
    id: `e${i}`,
    relation: "eq",
    terms: row.terms.map(
      ({ variable, coefficient }) => [variable, BigInt(coefficient)] as const,
    ),
    bound: BigInt(row.constant),
  }));
  return [...equalities, ...bounds];
}

/** Explanation weights in the indices of the model's proofs. */
function witness(
  graph: MixedGraph,
  rows: readonly LinearRelation[],
  explanation: Explanation,
): MixedFarkasWitness {
  const bounds: Rational[] = graph.edges.map(() => zero);
  const equalities: Rational[] = rows.map(() => zero);
  for (const { row, weight } of explanation) {
    const index = Number(row.slice(1));
    if (row.startsWith("b")) bounds[index] = weight;
    else if (row.startsWith("e")) equalities[index] = weight;
  }
  return { bounds, equalities };
}

/** Sparse lattices need the integer lattice of the equalities, with the
 * steady coordinates held where the rational point kept them. */
function heldRows(
  graph: MixedGraph,
  point: readonly Rational[],
  targets: readonly Target[],
  steady: ReadonlySet<string>,
): LinearRelation[] {
  return targets.flatMap(({ coordinate, target }) => {
    const value = point[graph.variables.indexOf(coordinate)]!;
    return steady.has(coordinate) &&
      value.denominator === 1n &&
      value.numerator === target
      ? [
          {
            kind: "linear" as const,
            terms: [{ variable: coordinate, coefficient: 1 }],
            constant: Number(target),
          },
        ]
      : [];
  });
}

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
  const held = heldRows(graph, solution.point, targets, steady);
  const seed = [...solution.point];
  const grid =
    latticeMixedGrid(graph, [...rows, ...held], seed, maxNodes) ??
    nearbyMixedGrid(graph, [...rows, ...held], seed, maxNodes);
  if (grid) return { status: "feasible", point: grid };
  return branchPlacement(graph, rows, targets, held);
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
