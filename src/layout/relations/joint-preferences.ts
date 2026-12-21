import type { LayoutProblem } from "../problem.js";
import type { LayoutResult } from "../types.js";
import {
  jointSketchRelations,
  qualifySketchRelations,
} from "./joint-sketch.js";
import {
  sketchSpacing,
  type SketchSpacing,
  SKETCH_GAP,
} from "./occupied-separations.js";
import { hintRelations } from "./rank.js";
import { rankTick, sketchRanks } from "./sketch-ranks.js";
import { restoreConflicts } from "./sketch-order.js";
import type { RecordSketchConflict } from "./sketch-order.js";
import type { DifferenceRelation, RelationSystem } from "../math/types.js";

/** Strict sketch order within a rank and between distinct ranks. */
function orders(
  problem: LayoutProblem,
  rank: 0 | 1,
  axis: 0 | 1,
  spacing: SketchSpacing,
) {
  const pins = problem.constraints.flatMap((c) =>
    c.kind === "pin" && c.strength === "preferred" ? [c] : [],
  );
  const relations: DifferenceRelation[] = [];
  for (const a of pins) {
    for (const b of pins) {
      const sameRank =
        rankTick(a.position[rank]) === rankTick(b.position[rank]);
      if ((axis === rank) === sameRank) continue;
      if (rankTick(a.position[axis]) >= rankTick(b.position[axis])) continue;
      relations.push({
        id: `sketch.${a.node}:${b.node}`,
        from: a.node,
        to: b.node,
        kind: "minimum",
        gap: spacing(a.node, b.node, axis, axis === rank ? 64 : SKETCH_GAP),
        size: a.node,
      });
    }
  }
  return relations;
}

function preferences(
  problem: LayoutProblem,
  rank: 0 | 1,
  axis: 0 | 1,
  spacing: SketchSpacing,
) {
  return qualifySketchRelations(
    {
      variables: [],
      anchors: [],
      relations: [
        ...(axis === rank ? hintRelations(sketchRanks(problem, rank)) : []),
        ...orders(problem, rank, axis, spacing),
      ],
    },
    axis,
  ).relations;
}

/** Keep a routing channel when a dropped preference restores engine rank order.
 * Preserve at most the normal rank gap, never more than the engine left free.
 */
function rankSeparation(
  relation: DifferenceRelation,
  original: LayoutResult,
  rank: 0 | 1,
  pinned: Set<string>,
): DifferenceRelation | null {
  const prefix = `${rank === 0 ? "x" : "y"}.`;
  if (
    !relation.id.startsWith(`${prefix}sketch.`) ||
    relation.kind !== "minimum"
  )
    return null;
  let from = relation.from.slice(2),
    to = relation.to.slice(2);
  if (pinned.has(from) && pinned.has(to)) return null;
  if (original.nodes[from][rank] > original.nodes[to][rank])
    [from, to] = [to, from];
  const a = original.nodes[from],
    b = original.nodes[to];
  if (a[rank] + a[rank + 2] > b[rank]) return null;
  return {
    id: `${prefix}separate.${from}:${to}`,
    from: `${prefix}${from}`,
    to: `${prefix}${to}`,
    kind: "minimum",
    gap: Math.min(64, b[rank] - a[rank] - a[rank + 2]),
    size: `${prefix}${from}`,
  };
}

/** Replace opposite engine separation bounds; required bounds always survive. */
function insertPreferences(
  system: RelationSystem,
  relations: DifferenceRelation[],
  original: LayoutResult,
  problem: LayoutProblem,
) {
  const direction = problem.constraints.find((c) => c.kind === "direction");
  const rank = direction?.direction === "right" ? 0 : 1;
  const pinned = new Set(
    problem.constraints.flatMap((c) =>
      c.kind === "pin" && c.strength === "required" ? [c.node] : [],
    ),
  );
  const originals = new Map<string, DifferenceRelation | null>();
  for (const relation of relations) {
    const prefix = relation.id.slice(0, 2);
    const from = relation.from.slice(2),
      to = relation.to.slice(2);
    const reverse = system.relations.findIndex(
      (r) => r.id === `${prefix}separate.${to}:${from}`,
    );
    originals.set(
      relation.id,
      reverse < 0
        ? rankSeparation(relation, original, rank, pinned)
        : system.relations[reverse],
    );
    if (reverse < 0) system.relations.push(relation);
    else system.relations[reverse] = relation;
  }
  return originals;
}

/** One checked relation graph for joint optimisation.
 * Recovery removes exactly the preferences in each witnessed positive cycle.
 * Reports use the existing unqualified source and node ids.
 */
export function jointSketchProblem(
  problem: LayoutProblem,
  original: LayoutResult,
  record?: RecordSketchConflict,
  text = original.nodes,
): RelationSystem | null {
  const direction = problem.constraints.find((c) => c.kind === "direction");
  const rank = direction?.direction === "right" ? 0 : 1;
  const system = jointSketchRelations(problem, original, text);
  const spacing = sketchSpacing(original.nodes, text);
  const originals = insertPreferences(
    system,
    [
      ...preferences(problem, rank, 0, spacing),
      ...preferences(problem, rank, 1, spacing),
    ],
    original,
    problem,
  );
  const dropped = restoreConflicts(system, originals, (relation, cycle) => {
    record?.(
      {
        ...relation,
        id: relation.id.slice(2),
        from: relation.from.slice(2),
        to: relation.to.slice(2),
        ...(relation.size === undefined
          ? {}
          : { size: relation.size.slice(2) }),
      },
      cycle.map((id) => id.slice(2)),
    );
  });
  return dropped === null ? null : system;
}
