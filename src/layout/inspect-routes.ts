import type { ResolvedMap, SourceMap } from "../schema.js";
import type { Constraint } from "./problem.js";
import type { Measurer } from "./ports.js";
import type { LayoutGraph, LayoutResult } from "./types.js";
import type { InspectRoutes } from "./same-rank-outcome.js";
import {
  routeDrawings,
  type RouteDrawings,
  type RouteRefinement,
} from "./route-drawings.js";
import { checkHard } from "./stages/hard-check.js";
import { TEXT } from "./stages/drawn.js";
import { drawingSize } from "./width.js";
import { byDrawing } from "./drawing-cache.js";
import { routePairs } from "./route-facts.js";
import { newRoutingDefects } from "./routing-defects.js";
import { routingPolicy, type Policy, type Reason } from "./screen-drawing.js";
import { crossingConflicts, routingConflictEdges } from "./route-conflicts.js";
import {
  constraintRule,
  deferredToPlacement,
  drawingDeferred,
  annotationPolicy,
} from "./drawing-constraints.js";
export { routingConflictEdges, type RouteRefinement };

export function requiredPins(source: SourceMap | ResolvedMap) {
  return new Set(
    (source.layout?.hints ?? []).flatMap((h) =>
      h.kind === "pin" && h.strength === "required" ? [`node:${h.node}`] : [],
    ),
  );
}

/** Before placeRelations the free-arrow inspector has only the active hints.
 * Lane order and arrow sides already apply, even on that first route. */
export function inspectorPolicy(
  source: SourceMap | ResolvedMap,
  constraints?: readonly Constraint[],
): Policy {
  const broken = constraintRule(drawingDeferred);
  return {
    ...routingPolicy,
    pairs: byDrawing(routePairs),
    crossings: true,
    pinned: requiredPins(source),
    conflictIds: routingConflictEdges,
    constraint: (c) =>
      broken(c) &&
      (!constraints ||
        c.kind === "lanes" ||
        !deferredToPlacement.includes(c.kind) ||
        constraints.some((h) => h.path === c.path)),
  };
}

/** Resolve every attempt like layout. Keep the engine as the reference
 * throughout retries, with separate facts for width refinement. */
export function createRouteInspector(
  source: SourceMap,
  graph: LayoutGraph,
  original: LayoutResult,
  measurer: Measurer,
  refinement?: RouteRefinement,
  constraints?: readonly Constraint[],
): InspectRoutes {
  return inspectRoutes(
    routeDrawings(source, graph, original, measurer, refinement),
    original,
    constraints,
  );
}

export function hardDrawingReport(routes: RouteDrawings, map: ResolvedMap) {
  const measure = routes.measure(map);
  return checkHard(routes.source, map, {
    textSize: drawingSize(measure),
    // The per-drawing measurer already scales the nominal arrow label.
    measureLabel: (text, style) =>
      measure.measure(text, { ...style, fontSize: TEXT }),
  });
}

export function preferredHard(
  routes: RouteDrawings,
): NonNullable<Policy["hard"]> {
  const report = byDrawing(
    ({ map }: Parameters<NonNullable<Policy["hard"]>>[0]) =>
      hardDrawingReport(routes, map),
  );
  return (facts) => report(facts).hard;
}

export function statedInspectors(
  routes: RouteDrawings,
  incumbent: LayoutResult,
) {
  const ordinary = inspectRoutes(routes, incumbent);
  let preferred: InspectRoutes | undefined;
  return (rankHard?: boolean) =>
    rankHard
      ? (preferred ??= inspectRoutes(
          routes,
          incumbent,
          undefined,
          undefined,
          true,
        ))
      : ordinary;
}

function addsHard(decision: { reasons: Reason[] }, preferred: boolean) {
  return preferred && decision.reasons.some(({ rule }) => rule === "hard");
}

export function inspectRoutes(
  routes: RouteDrawings,
  incumbent: LayoutResult,
  constraints?: readonly Constraint[],
  crossingRepairs?: Policy["crossingRepairs"],
  preferred = false,
): InspectRoutes {
  const { draw, source, refinement } = routes;
  const policy = inspectorPolicy(source, constraints);
  policy.crossingRepairs = crossingRepairs;
  if (preferred) policy.hard = preferredHard(routes);
  const engine = draw(routes.original);
  const before = draw(incumbent);
  const rawRefs = [before.raw, engine.raw] as const;
  const annotations = annotationPolicy(policy);
  const refined = refinement && ([before.refined(), engine.refined()] as const);
  return (candidate, refusal) => {
    const after = draw(candidate);
    const raw = newRoutingDefects(policy, rawRefs, after.raw);
    const conflicts = new Set(routingConflictEdges(raw, after.raw.map));
    let safe = raw.safe;
    let addsHardDefects = addsHard(raw, preferred);
    if (refined) {
      const final = after.refined();
      const decision = newRoutingDefects(annotations, refined, final);
      for (const id of routingConflictEdges(decision, final.map))
        conflicts.add(id);
      safe &&= decision.safe;
      addsHardDefects ||= addsHard(decision, preferred);
    }
    if (refusal && addsHardDefects) refusal.addsHardDefects = true;
    if (refusal && raw.crossingRefs)
      refusal.crossing = crossingConflicts(
        after.raw,
        raw.crossingRefs,
        conflicts,
      );
    return safe || conflicts.size ? [...conflicts] : null;
  };
}
