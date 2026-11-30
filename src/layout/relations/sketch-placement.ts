import type { LayoutProblem } from "../problem.js";
import type { LayoutResult } from "../types.js";
import { crossRelations } from "./cross.js";
import { normalizeRelations } from "./normalize.js";
import { sketchRanks } from "./sketch-ranks.js";
import { hintRelations, rankRelations } from "./rank.js";
import { solveRelations } from "./solve.js";
import type { RelationGraph } from "./types.js";
import { containMembers } from "./sketch-lanes.js";
import { arrowObjective } from "./objective.js";
import { optimiseArrows } from "./optimise.js";
import type { RecordSketchConflict } from "./sketch-order.js";
import { followSketchOrder, restoreConflicts } from "./sketch-order.js";

/** Measure centre-to-pin distance against the graph's fixed zero vertex. */
function pinObjective(
  problem: LayoutProblem,
  graph: RelationGraph,
  axis: 0 | 1,
) {
  const vertices = new Map(graph.variables.map((id, i) => [id, i + 1]));
  return problem.constraints.flatMap((hint) => {
    if (hint.kind !== "pin" || hint.strength !== "preferred") return [];
    const from = vertices.get(hint.node)!;
    const offset = -Math.round(
      hint.position[axis] * 64 - graph.sizes[from - 1] / 2,
    );
    if (!Number.isSafeInteger(offset))
      throw new RangeError(
        "Preferred pin offset exceeds the exact integer range",
      );
    return [{ from, to: 0, weight: 1, offset }];
  });
}

/** Propose certified cross-axis positions after engine placement. Rank
 * coordinates stay fixed; boxes sharing a rank follow their sketch pins.
 * Routing and quality inspection decide separately whether to use the result.
 */
export function sketchPlacement(
  problem: LayoutProblem,
  original: LayoutResult,
  minimum?: number,
  sketchOrder = true,
  record?: RecordSketchConflict,
): LayoutResult["nodes"] | null {
  const direction = problem.constraints.find((c) => c.kind === "direction");
  const cross = direction?.direction === "right" ? 1 : 0;
  const gap = 16;
  const system = crossRelations(problem, original.nodes, gap, minimum);
  containMembers(problem, original, system, cross);
  if (
    sketchOrder
      ? !followSketchOrder(problem, system, cross, gap, record)
      : solveRelations(system).status === "contradictory"
  )
    return null;
  const graph = normalizeRelations(system);
  return placeAxis(original, graph, cross, [
    ...arrowObjective(problem, graph),
    ...pinObjective(problem, graph, cross),
  ]);
}

/** The rank axis fits pin centres subject to forward-arrow gaps. */
export function sketchRankPlacement(
  problem: LayoutProblem,
  original: LayoutResult,
  groupRanks = false,
  record?: RecordSketchConflict,
) {
  const direction = problem.constraints.find((c) => c.kind === "direction");
  const rank = direction?.direction === "right" ? 0 : 1;
  const system = rankRelations(problem, original.nodes, 64, 0);
  containMembers(problem, original, system, rank, true);
  const groups = groupRanks ? hintRelations(sketchRanks(problem, rank)) : [];
  if (groupRanks && !groups.length) return null;
  system.relations.push(...groups);
  if (
    !restoreConflicts(system, new Map(groups.map((r) => [r.id, null])), record)
  )
    return null;
  const graph = normalizeRelations(system);
  return placeAxis(original, graph, rank, pinObjective(problem, graph, rank));
}

function placeAxis(
  original: LayoutResult,
  graph: RelationGraph,
  axis: 0 | 1,
  terms: ReturnType<typeof arrowObjective>,
) {
  if (!terms.length) return null;
  try {
    const optimum = optimiseArrows(graph, terms, [
      0,
      ...graph.variables.map((id) => (original.nodes[id]?.[axis] ?? 0) * 64),
    ]);
    if (!optimum) return null;
    return Object.fromEntries(
      graph.variables.slice(1).map((id, i) => {
        const box = [...original.nodes[id]] as LayoutResult["nodes"][string];
        box[axis] = optimum.positions[i + 2] / 64;
        return [id, box];
      }),
    );
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("objective pivot limit")
    )
      return null;
    throw error;
  }
}

export function sketchPlacements(
  problem: LayoutProblem,
  original: LayoutResult,
  record?: RecordSketchConflict,
) {
  const placements = [
    sketchPlacement(problem, original, 0, false),
    sketchPlacement(problem, original, 0, true, record),
  ];
  for (const grouped of [false, true]) {
    const ranked = sketchRankPlacement(problem, original, grouped, record);
    if (!ranked) continue;
    placements.push(
      ranked,
      sketchPlacement(problem, { ...original, nodes: ranked }, 0, true, record),
    );
  }
  return placements;
}
