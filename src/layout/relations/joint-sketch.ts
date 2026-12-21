import type { LayoutProblem } from "../problem.js";
import type { LayoutResult } from "../types.js";
import { sketchSpacing, SKETCH_GAP } from "./occupied-separations.js";
import { crossRelations } from "./cross.js";
import { rankRelations } from "./rank.js";
import { containMembers } from "./sketch-lanes.js";
import type { RelationSystem } from "../math/types.js";

/** Qualify variables and source ids so both axes share one solver graph. */
export function qualifySketchRelations(
  system: RelationSystem,
  axis: 0 | 1,
): RelationSystem {
  const name = (id: string) => `${axis === 0 ? "x" : "y"}.${id}`;
  return {
    variables: system.variables.map((v) => ({ ...v, id: name(v.id) })),
    anchors: system.anchors.map((a) => ({
      ...a,
      id: name(a.id),
      variable: name(a.variable),
    })),
    relations: system.relations.map((r) => ({
      ...r,
      id: name(r.id),
      from: name(r.from),
      to: name(r.to),
      ...(r.size === undefined ? {} : { size: name(r.size) }),
    })),
  };
}

/** Hard sketch bounds over both coordinates, without placing or routing boxes.
 * The engine supplies forward ranks and separation order, not coordinate floors.
 * Lane extents remain fixed as in the existing sketch proposals.
 * Sketch preferences and their contradiction recovery are added separately.
 */
export function jointSketchRelations(
  problem: LayoutProblem,
  original: LayoutResult,
  text = original.nodes,
): RelationSystem {
  const direction = problem.constraints.find((c) => c.kind === "direction");
  const rank = direction?.direction === "right" ? 0 : 1;
  const axes = ([0, 1] as const).map((axis) => {
    const system =
      axis === rank
        ? rankRelations(
            problem,
            original.nodes,
            64,
            0,
            sketchSpacing(original.nodes, text),
          )
        : crossRelations(problem, original.nodes, SKETCH_GAP, 0, text);
    containMembers(problem, original, system, axis, axis === rank);
    return qualifySketchRelations(system, axis);
  });
  return {
    variables: axes.flatMap((s) => s.variables),
    anchors: axes.flatMap((s) => s.anchors),
    relations: axes.flatMap((s) => s.relations),
  };
}
