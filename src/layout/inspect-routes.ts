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
import { routePairs, type DrawingFacts } from "./route-facts.js";
import {
  routingPolicy,
  screenDrawing,
  type Policy,
  type Reason,
} from "./screen-drawing.js";
import { routingConflictEdges } from "./route-conflicts.js";
import {
  constraintRule,
  deferredToPlacement,
  drawingDeferred,
  annotationPolicy,
} from "./drawing-constraints.js";
import { addedCrossings, newHardDefects } from "./hint-defects.js";
import { inspectCandidate, type Decision } from "./inspect-route-candidate.js";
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
  reportHintDefects?: boolean,
) {
  const ordinary = inspectRoutes(
    routes,
    incumbent,
    undefined,
    undefined,
    false,
    reportHintDefects,
  );
  let preferred: InspectRoutes | undefined;
  return (rankHard?: boolean) =>
    rankHard
      ? (preferred ??= inspectRoutes(
          routes,
          incumbent,
          undefined,
          undefined,
          true,
          reportHintDefects,
        ))
      : ordinary;
}

export function inspectRoutes(
  routes: RouteDrawings,
  incumbent: LayoutResult,
  constraints?: readonly Constraint[],
  crossingRepairs?: Policy["crossingRepairs"],
  preferred = false,
  reportHintDefects = false,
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
  const describe = reportHintDefects
    ? (
        after: DrawingFacts,
        refs: readonly DrawingFacts[],
        decision: Decision,
      ) => describeRefusal(routes, after, refs, decision)
    : undefined;
  const inspection = {
    policy,
    rawRefs,
    annotations,
    refined,
    preferred,
    describe,
  };
  return (candidate, refusal) =>
    inspectCandidate(draw(candidate), inspection, refusal);
}

function describeRefusal(
  routes: RouteDrawings,
  after: DrawingFacts,
  refs: readonly DrawingFacts[],
  decision: Decision,
) {
  if (decision.safe) return [];
  const hard = decision.crossingRefs
    ? []
    : newHardDefects(
        hardDrawingReport(routes, refs[0]!.map),
        hardDrawingReport(routes, after.map),
      );
  return hard.concat(addedCrossings(after, decision.crossingRefs ?? []));
}
