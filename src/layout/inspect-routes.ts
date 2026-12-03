import type { ResolvedMap, SourceMap } from "../schema.js";
import type { Measurer } from "./ports.js";
import type { LayoutGraph, LayoutResult } from "./types.js";
import type { Contact } from "./stages/quality.js";
import type { InspectRoutes } from "./same-rank-outcome.js";
import { resolveMeasured } from "./resolve-measured.js";
import { placeAnnotations } from "./stages/placement.js";
import { newRoutingDefects } from "./routing-defects.js";
import { atWidth } from "./width.js";
import { refine } from "./stages/refine.js";
import { checkHints } from "./stages/hints.js";

export interface RouteRefinement {
  measurer: Measurer;
  widthEm: number;
}

/** Resolve every attempt like layout, comparing it to the engine drawing,
 * never to a previous retry. The checker remeasures labels independently.
 */
export function createRouteInspector(
  source: SourceMap,
  graph: LayoutGraph,
  original: LayoutResult,
  measurer: Measurer,
  refinement?: RouteRefinement,
): InspectRoutes {
  const measuredAt = (map: ResolvedMap) =>
    refinement
      ? atWidth(refinement.measurer, map, refinement.widthEm)
      : measurer;
  const resolve = (result: LayoutResult) =>
    placeAnnotations(resolveMeasured(source, graph, result, measurer));
  const compare = (before: ResolvedMap, after: ResolvedMap) =>
    routingConflictEdges(
      newRoutingDefects(
        source,
        before,
        after,
        { measureLabel: measuredAt(before) },
        { measureLabel: measuredAt(after) },
      ),
      after,
    );
  const before = resolve(original);
  const refinedBefore = refinement ? refine(before, measuredAt(before)) : null;
  return (candidate) => {
    const after = resolve(candidate);
    const rawConflicts = [
      ...new Set(
        compare(before, after).concat(requiredGeometryConflicts(source, after)),
      ),
    ];
    if (!refinedBefore) return rawConflicts;
    const refinedAfter = refine(after, measuredAt(after));
    return [
      ...new Set([...rawConflicts, ...compare(refinedBefore, refinedAfter)]),
    ];
  };
}

/** A repeat's scenario and badge index distinguish multiple passes on a step.
 * Exact identities also keep colons in source arrow and step ids intact.
 */
export function routingConflictEdges(
  contacts: readonly Contact[],
  resolved: ResolvedMap,
): string[] {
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
        [a, b].flatMap((id) => (arrows.has(id) ? [arrows.get(id)!] : [])),
      ),
    ),
  ];
}

/** Required sides and pins are absolute, even if the engine missed one. */
function requiredGeometryConflicts(
  source: SourceMap,
  resolved: ResolvedMap,
): string[] {
  const hints = source.layout?.hints.filter(
    (hint) =>
      (hint.kind === "side" || hint.kind === "pin") &&
      hint.strength === "required",
  );
  if (!hints?.length) return [];
  return checkHints({ ...source, layout: { hints } }, resolved).flatMap(
    (verdict) => {
      if (verdict.holds !== false) return [];
      if (verdict.kind === "side") return [verdict.edge];
      return verdict.kind === "pin" ? [`node:${verdict.node}`] : [];
    },
  );
}
