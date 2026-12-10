import type { ResolvedMap, SourceMap } from "../schema.js";
import type { Constraint } from "./problem.js";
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

const unique = (ids: readonly string[]) => [...new Set(ids)];

export interface RouteRefinement {
  measurer: Measurer;
  widthEm: number;
}

/** Boxes held by required pins may overlap by the author's choice: the report
 * shows that defect, but it is no reason to reject a route. */
function requiredPinNodes(source: SourceMap): Set<string> {
  return new Set(
    (source.layout?.hints ?? []).flatMap((h) =>
      h.kind === "pin" && h.strength === "required" ? [`node:${h.node}`] : [],
    ),
  );
}

function routeMeasurer(measurer: Measurer, refinement?: RouteRefinement) {
  return (map: ResolvedMap) =>
    refinement
      ? atWidth(refinement.measurer, map, refinement.widthEm)
      : measurer;
}

/** Resolve every attempt like layout, comparing it to the engine drawing,
 * never to a previous retry. The checker remeasures labels independently.
 * Stage constraints defer hints that a later placement stage will apply.
 * On an edgeless stage, independently proven exact pins replace the
 * tolerant pin check; contact comparison still uses resolved drawings.
 */
export function createRouteInspector(
  source: SourceMap,
  graph: LayoutGraph,
  original: LayoutResult,
  measurer: Measurer,
  refinement?: RouteRefinement,
  constraints?: readonly Constraint[],
  verifyPins?: (candidate: LayoutResult) => boolean,
): InspectRoutes {
  const measuredAt = routeMeasurer(measurer, refinement);
  const resolve = (result: LayoutResult) =>
    placeAnnotations(resolveMeasured(source, graph, result, measurer));
  const pinned = requiredPinNodes(source);
  const compare = (before: ResolvedMap, after: ResolvedMap) =>
    routingConflictEdges(
      newRoutingDefects(
        source,
        before,
        after,
        { measureLabel: measuredAt(before) },
        { measureLabel: measuredAt(after) },
      ).filter(({ a, b }) => !(pinned.has(a) && pinned.has(b))),
      after,
    );
  const before = resolve(original);
  const refinedBefore = refinement ? refine(before, measuredAt(before)) : null;
  return (candidate) => {
    const after = resolve(candidate);
    const rawConflicts = unique([
      ...compare(before, after),
      ...(verifyPins?.(candidate)
        ? []
        : requiredGeometryConflicts(source, after, constraints)),
    ]);
    if (!refinedBefore) return rawConflicts;
    const refinedAfter = refine(after, measuredAt(after));
    return unique([...rawConflicts, ...compare(refinedBefore, refinedAfter)]);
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
        // Two boxes on top of each other conflict as boxes, not as arrows.
        a.startsWith("node:") && b.startsWith("node:")
          ? [a, b]
          : [a, b].flatMap((id) => (arrows.has(id) ? [arrows.get(id)!] : [])),
      ),
    ),
  ];
}

/** Required sides and pins are absolute, even if the engine missed one. */
function requiredGeometryConflicts(
  source: SourceMap,
  resolved: ResolvedMap,
  constraints?: readonly Constraint[],
): string[] {
  return checkHints(source, resolved).flatMap((verdict) => {
    if (verdict.strength !== "required" || verdict.holds !== false) return [];
    if (verdict.kind !== "side" && verdict.kind !== "pin") return [];
    if (constraints && !constraints.some((c) => c.path === verdict.path))
      return [];
    return [verdict.kind === "side" ? verdict.edge : `node:${verdict.node}`];
  });
}
