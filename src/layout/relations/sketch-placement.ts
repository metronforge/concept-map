import type { LayoutProblem } from "../problem.js";
import type { LayoutResult } from "../types.js";
import type { SketchGeometry } from "../sketch-geometry.js";
import { sketchSpacing, SKETCH_GAP } from "./occupied-separations.js";
import { crossRelations } from "./cross.js";
import { normalizeRelations } from "../math/normalize.js";
import { sketchRanks } from "./sketch-ranks.js";
import { hintRelations, rankRelations } from "./rank.js";
import { solveRelations } from "../math/solve.js";
import type { RelationGraph } from "../math/types.js";
import { containMembers } from "./sketch-lanes.js";
import { arrowObjective } from "./objective.js";
import { pinObjective } from "./pin-objective.js";
import { optimiseFlow } from "../math/flow-place.js";
import type { RecordSketchConflict } from "./sketch-order.js";
import { followSketchOrder, restoreConflicts } from "./sketch-order.js";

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
  occupied = original.nodes,
  text = occupied,
): LayoutResult["nodes"] | null {
  const direction = problem.constraints.find((c) => c.kind === "direction");
  const cross = direction?.direction === "right" ? 1 : 0;
  problem.attempt?.();
  const system = crossRelations(
    problem,
    original.nodes,
    SKETCH_GAP,
    minimum,
    occupied,
  );
  containMembers(problem, original, system, cross);
  if (
    sketchOrder
      ? !followSketchOrder(
          problem,
          system,
          cross,
          SKETCH_GAP,
          record,
          sketchSpacing(original.nodes, text),
        )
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
  text = original.nodes,
) {
  const direction = problem.constraints.find((c) => c.kind === "direction");
  const rank = direction?.direction === "right" ? 0 : 1;
  const system = rankRelations(
    problem,
    original.nodes,
    64,
    0,
    sketchSpacing(original.nodes, text),
  );
  containMembers(problem, original, system, rank, true);
  const groups = groupRanks ? hintRelations(sketchRanks(problem, rank)) : [];
  if (groupRanks && !groups.length) return null;
  problem.attempt?.();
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
    const optimum = optimiseFlow(graph, terms);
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
  geometry?: SketchGeometry,
) {
  const place = (nodes: LayoutResult["nodes"], order = true) => {
    const extents = geometry?.(nodes);
    return sketchPlacement(
      problem,
      { ...original, nodes },
      0,
      order,
      record,
      extents?.occupied,
      extents?.text,
    );
  };
  const placements = [place(original.nodes, false), place(original.nodes)];
  const text = geometry?.(original.nodes).text;
  for (const grouped of [false, true]) {
    const ranked = sketchRankPlacement(
      problem,
      original,
      grouped,
      record,
      text,
    );
    if (ranked) placements.push(ranked, place(ranked));
  }
  return placements;
}
