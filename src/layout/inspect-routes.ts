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
import { newRoutingDefects } from "./routing-defects.js";
import { routingPolicy, type Policy } from "./screen-drawing.js";
import { routingConflictEdges } from "./route-conflicts.js";
export { routingConflictEdges, type RouteRefinement };

export function requiredPins(source: SourceMap | ResolvedMap) {
  return new Set(
    (source.layout?.hints ?? []).flatMap((h) =>
      h.kind === "pin" && h.strength === "required" ? [`node:${h.node}`] : [],
    ),
  );
}

/** Required pins can deliberately overlap. Only required sides and pins due
 * at this placement stage are absolute, and only on the raw drawing. */
export function inspectorPolicy(
  source: SourceMap | ResolvedMap,
  constraints?: readonly Constraint[],
): Policy {
  return {
    ...routingPolicy,
    pinned: requiredPins(source),
    conflictIds: routingConflictEdges,
    constraint: (c) =>
      c.holds === false &&
      (c.kind === "pin" || c.kind === "side") &&
      (!constraints || constraints.some((h) => h.path === c.path)),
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

export function inspectRoutes(
  routes: RouteDrawings,
  incumbent: LayoutResult,
  constraints?: readonly Constraint[],
): InspectRoutes {
  const { draw, source, refinement } = routes;
  const policy = inspectorPolicy(source, constraints);
  const engine = draw(routes.original);
  const before = draw(incumbent);
  const rawRefs = [before.raw, engine.raw] as const;
  const refined = refinement && ([before.refined(), engine.refined()] as const);
  return (candidate) => {
    const after = draw(candidate);
    const raw = routingConflictEdges(
      newRoutingDefects(policy, rawRefs, after.raw),
      after.raw.map,
    );
    if (!refined) return raw;
    const final = after.refined();
    const conflicts = newRoutingDefects(
      { ...policy, constraint: undefined },
      refined,
      final,
    );
    return [
      ...new Set([...raw, ...routingConflictEdges(conflicts, final.map)]),
    ];
  };
}
