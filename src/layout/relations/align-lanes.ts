import type { LayoutProblem } from "../problem.js";
import type { LayoutBox, LayoutResult } from "../types.js";
import { applyRelations } from "./apply.js";
import { laneRankRelations } from "./lane-rank.js";
import { solveRelations } from "../math/solve.js";
import type { RelationSystem } from "../math/types.js";

/** Prefer a lane-path witness when lane order itself forbids the hint.
 * applyRelations checks the selected witness against the complete system.
 */
function solveLaneRanks(system: RelationSystem) {
  const solution = solveRelations(system);
  if (solution.status !== "contradictory") return solution;
  const lanes = solveRelations({
    ...system,
    relations: system.relations.filter((r) => !r.id.startsWith("edges.")),
  });
  return lanes.status === "contradictory" ? lanes : solution;
}

function lanePlacement(
  problem: LayoutProblem,
  original: LayoutResult,
  rankGap: number,
) {
  const system = laneRankRelations(problem, original, rankGap);
  const result = solveLaneRanks(system);
  if (
    result.status !== "contradictory" ||
    !problem.groups.some(
      ({ id }) => !problem.nodes.some((node) => node.lane === id),
    )
  )
    return { system, result };
  // Retry without the engine's empty-lane padding. The authored minimum
  // remains mandatory, and the new witness is checked on the retry system.
  const retry = laneRankRelations(problem, original, rankGap, false);
  const repaired = solveLaneRanks(retry);
  return repaired.status === "contradictory"
    ? { system, result }
    : { system: retry, result: repaired };
}

function boundaryBoxes(original: LayoutResult, axis: 0 | 1) {
  const boxes = { ...original.nodes };
  for (const [id, box] of Object.entries(original.lanes)) {
    const start: LayoutBox = [0, 0, 0, 0];
    start[axis] = box[axis];
    const end: LayoutBox = [...start];
    end[axis] += box[axis + 2];
    boxes[`$lane.${id}.start`] = start;
    boxes[`$lane.${id}.end`] = end;
  }
  return boxes;
}

function laneBoxes(
  original: LayoutResult,
  aligned: LayoutResult["nodes"],
  axis: 0 | 1,
): LayoutResult["lanes"] {
  return Object.fromEntries(
    Object.entries(original.lanes).map(([id, box]) => {
      const start = aligned[`$lane.${id}.start`][axis];
      const end = aligned[`$lane.${id}.end`][axis];
      const next: LayoutBox = [...box];
      next[axis] = start;
      // Avoid subtracting unchanged fractional boundaries to recover a size.
      if (start !== box[axis] || end !== box[axis] + box[axis + 2])
        next[axis + 2] = end - start;
      return [id, next];
    }),
  );
}

/** Apply rank alignment to nodes and lane boundaries together. Cross-axis
 * separation, lane widening and rerouting remain the caller's next stages.
 */
export function alignLaneRanks(
  problem: LayoutProblem,
  original: LayoutResult,
  rankGap: number,
) {
  if (
    !problem.constraints.some(
      (c) =>
        c.kind === "sameRank" ||
        (c.kind === "pin" && c.strength === "required"),
    )
  )
    return {
      status: "determined" as const,
      nodes: original.nodes,
      lanes: original.lanes,
    };
  const direction = problem.constraints.find((c) => c.kind === "direction");
  const axis = direction?.direction === "right" ? 0 : 1;
  const { system, result } = lanePlacement(problem, original, rankGap);
  const aligned = applyRelations(
    system,
    result,
    boundaryBoxes(original, axis),
    axis,
  );
  if (aligned.status === "contradictory") return aligned;
  return {
    status: "determined" as const,
    nodes: Object.fromEntries(
      Object.keys(original.nodes).map((id) => [id, aligned.nodes[id]]),
    ),
    lanes: laneBoxes(original, aligned.nodes, axis),
  };
}
