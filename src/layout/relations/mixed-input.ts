import type { RelationSystem } from "./types.js";
import type { LinearRelation } from "./linear.js";
import { normalizeRelations } from "./normalize.js";

/** Keep pins and source equalities available to exact equality elimination.
 * Bounds still contain both sides; proof equality indices refer to these
 * source rows first, followed by caller rows. Constants are integer ticks.
 */
export function mixedInput(system: RelationSystem, rows: LinearRelation[]) {
  const graph = normalizeRelations(system);
  const equalIds = new Set(
    system.relations.filter((r) => r.kind === "equal").map((r) => r.id),
  );
  const source: LinearRelation[] = graph.edges
    .filter(
      (e) =>
        !e.source.reverse &&
        (e.source.kind === "anchor" || equalIds.has(e.source.id)),
    )
    .map((e) => ({
      kind: "linear",
      terms: [
        ...(e.to
          ? [{ variable: graph.variables[e.to - 1], coefficient: 1 }]
          : []),
        ...(e.from
          ? [{ variable: graph.variables[e.from - 1], coefficient: -1 }]
          : []),
      ],
      constant: e.weight,
    }));
  return { graph, rows: [...source, ...rows] };
}
