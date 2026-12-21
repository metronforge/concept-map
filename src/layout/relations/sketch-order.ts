import type { SketchSpacing } from "./occupied-separations.js";
import { rankTick } from "./sketch-ranks.js";
import type { LayoutProblem } from "../problem.js";
import { checkRelations } from "../math/check.js";
import { solveRelations } from "../math/solve.js";
import type { DifferenceRelation, RelationSystem } from "../math/types.js";

export type RecordSketchConflict = (
  relation: DifferenceRelation,
  cycle: readonly string[],
) => void;

/** Restore the engine bound for each sketch pair in a checked positive cycle. */
export function restoreConflicts(
  system: RelationSystem,
  originals: ReadonlyMap<string, DifferenceRelation | null>,
  record?: RecordSketchConflict,
): DifferenceRelation[] | null {
  const dropped: DifferenceRelation[] = [];
  for (;;) {
    const result = solveRelations(system);
    if (result.status !== "contradictory") break;
    if (!checkRelations(system, result))
      throw new Error("Invalid sketch cycle");
    const pairs = new Set(
      result.cycle.filter((s) => s.kind === "relation").map((s) => s.id),
    );
    const count = dropped.length;
    system.relations = system.relations.flatMap((relation) => {
      const engine = originals.get(relation.id);
      if (engine === undefined || !pairs.has(relation.id)) return relation;
      dropped.push(relation);
      record?.(
        relation,
        result.cycle.map((source) => source.id),
      );
      return engine ?? [];
    });
    if (dropped.length === count) return null;
  }
  return dropped;
}

function preferredPins(problem: LayoutProblem) {
  return new Map(
    problem.constraints.flatMap((c) =>
      c.kind === "pin" && c.strength === "preferred"
        ? [[c.node, c.position] as const]
        : [],
    ),
  );
}

export function followSketchOrder(
  problem: LayoutProblem,
  system: RelationSystem,
  cross: 0 | 1,
  gap: number,
  record?: RecordSketchConflict,
  spacing?: SketchSpacing,
): DifferenceRelation[] | null {
  const rank = 1 - cross;
  const pins = preferredPins(problem);
  const originals = new Map<string, DifferenceRelation | null>();
  const indices = new Map(system.relations.map((r, i) => [r.id, i]));
  for (const [from, a] of pins) {
    for (const [to, b] of pins) {
      if (rankTick(a[rank]) !== rankTick(b[rank]) || a[cross] >= b[cross])
        continue;
      if (indices.has(`separate.${from}:${to}`)) continue;
      const id = `sketch.${from}:${to}`;
      const order: DifferenceRelation = {
        id,
        from,
        to,
        kind: "minimum",
        gap: spacing?.(from, to, cross, gap) ?? gap,
        size: from,
      };
      const reverse = indices.get(`separate.${to}:${from}`);
      if (reverse === undefined) {
        // Boxes on separate drawn ranks have no engine bound to restore.
        originals.set(id, null);
        system.relations.push(order);
      } else {
        originals.set(id, system.relations[reverse]);
        system.relations[reverse] = order;
      }
    }
  }
  return restoreConflicts(system, originals, record);
}
