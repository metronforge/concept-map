import type { ResolvedMap, SourceMap } from "../schema.js";
import type { Constraint } from "./problem.js";
import type { Measurer } from "./ports.js";
import type { LayoutGraph, LayoutResult } from "./types.js";
import type { InspectRoutes } from "./same-rank-outcome.js";
import { routeDrawings, type RouteRefinement } from "./route-drawings.js";
import { newRoutingDefects } from "./routing-defects.js";
import { routingPolicy, type Policy } from "./screen-drawing.js";
import { routingConflictEdges } from "./route-conflicts.js";
export { routingConflictEdges, type RouteRefinement };

/** Required pins can deliberately overlap. Only required sides and pins due
 * at this placement stage are absolute, and only on the raw drawing. */
export function inspectorPolicy(
  source: SourceMap | ResolvedMap,
  constraints?: readonly Constraint[],
): Policy {
  const pinned = new Set(
    (source.layout?.hints ?? []).flatMap((h) =>
      h.kind === "pin" && h.strength === "required" ? [`node:${h.node}`] : [],
    ),
  );
  return {
    ...routingPolicy,
    pinned,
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
  const draw = routeDrawings(source, graph, measurer, refinement);
  const policy = inspectorPolicy(source, constraints);
  const before = draw(original);
  const refined = refinement && before.refined();
  return (candidate) => {
    const after = draw(candidate);
    const raw = routingConflictEdges(
      newRoutingDefects(policy, before.raw, after.raw),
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
