import type { ResolvedMap } from "../schema.js";
import type { Contact } from "./stages/quality.js";
import { pairId, type DrawingFacts } from "./route-facts.js";

/** Name only pairs added against a reference that rejected the crossing
 * count. The same two arrows can cross several times. */
export function crossingConflicts(
  candidate: DrawingFacts,
  references: DrawingFacts[],
  conflicts: Set<string>,
) {
  const arrows = new Set(conflicts);
  for (const ref of references) {
    const known = new Set(
      ref.crossingReport!.pairs.map(([a, b]) => pairId("crossing", a, b)),
    );
    for (const [a, b] of candidate.crossingReport!.pairs)
      if (!known.has(pairId("crossing", a, b))) arrows.add(a).add(b);
  }
  return { conflicts: [...arrows] };
}

/** Both direct contact diagnostics and a complete safety decision can name
 * route conflicts. Keep colon-containing arrow and step ids intact. */
export function routingConflictEdges(
  contacts: readonly Contact[] | { conflicts: string[] },
  resolved: ResolvedMap,
): string[] {
  if ("conflicts" in contacts) return contacts.conflicts;
  const arrows = new Map<string, string>();
  for (const id of Object.keys(resolved.edges))
    for (const kind of ["line", "label", "step"])
      arrows.set(`${kind}:${id}`, id);
  resolved.scenarios.forEach((scenario, i) => {
    scenario.repeatBadges?.forEach((badge, j) => {
      arrows.set(`repeat:${i}:${j}:${badge.step}`, badge.edge);
    });
  });
  return [
    ...new Set(
      contacts.flatMap(({ a, b }) =>
        a.startsWith("node:") && b.startsWith("node:")
          ? [a, b]
          : [a, b].flatMap((id) => (arrows.has(id) ? [arrows.get(id)!] : [])),
      ),
    ),
  ];
}
