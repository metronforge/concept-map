import type { RelationGraph, RelationSystem } from "./types.js";
import type { LinearRelation } from "../math/linear.js";
import { normalizeRelations } from "./normalize.js";

/** Source equality order shared by the solver input and proof support. */
export function sourceEqualityEdges(
  system: RelationSystem,
  graph: RelationGraph,
) {
  const equalIds = new Set(
    system.relations.filter((r) => r.kind === "equal").map((r) => r.id),
  );
  return graph.edges.filter(
    (e) =>
      !e.source.reverse &&
      (e.source.kind === "anchor" || equalIds.has(e.source.id)),
  );
}

/** Keep pins and source equalities available to exact equality elimination.
 * Bounds still contain both sides; proof equality indices refer to these
 * source rows first, followed by caller rows. Constants are integer ticks.
 */
export function mixedInput(system: RelationSystem, rows: LinearRelation[]) {
  const graph = normalizeRelations(system);
  const source: LinearRelation[] = sourceEqualityEdges(system, graph).map(
    (e) => ({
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
    }),
  );
  return { graph, rows: [...source, ...rows] };
}
