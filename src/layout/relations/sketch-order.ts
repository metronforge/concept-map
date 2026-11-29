import type { LayoutProblem } from "../problem.js";
import type { LayoutResult } from "../types.js";
import { checkRelations } from "./check.js";
import { solveRelations } from "./solve.js";
import type { DifferenceRelation, RelationSystem } from "./types.js";

/** Restore the engine bound for each sketch pair in a checked positive cycle. */
function restoreConflicts(
  system: RelationSystem,
  originals: Map<string, DifferenceRelation>,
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
    system.relations = system.relations.map((relation) => {
      const engine = originals.get(relation.id);
      if (!engine || !pairs.has(relation.id)) return relation;
      dropped.push(relation);
      originals.delete(relation.id);
      return engine;
    });
    if (dropped.length === count) return null;
  }
  return dropped;
}

export function followSketchOrder(
  problem: LayoutProblem,
  nodes: LayoutResult["nodes"],
  system: RelationSystem,
  cross: 0 | 1,
): DifferenceRelation[] | null {
  const rank = 1 - cross;
  const pins = new Map(
    problem.constraints.flatMap((c) =>
      c.kind === "pin" && c.strength === "preferred"
        ? [[c.node, c.position] as const]
        : [],
    ),
  );
  const originals = new Map<string, DifferenceRelation>();
  for (const [index, relation] of system.relations.entries()) {
    if (!relation.id.startsWith("separate.")) continue;
    const from = pins.get(relation.from);
    const to = pins.get(relation.to);
    if (!from || !to || from[rank] !== to[rank] || from[cross] <= to[cross])
      continue;
    const a = nodes[relation.from];
    const b = nodes[relation.to];
    if (a[rank] + a[rank + 2] / 2 !== b[rank] + b[rank + 2] / 2) continue;
    const id = `sketch.${relation.to}:${relation.from}`;
    originals.set(id, relation);
    system.relations[index] = {
      ...relation,
      id,
      from: relation.to,
      to: relation.from,
      size: relation.to,
    };
  }
  return restoreConflicts(system, originals);
}
