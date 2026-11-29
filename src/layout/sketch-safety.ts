import type { SourceMap } from "../schema.js";
import type { LayoutGraph, LayoutResult } from "./types.js";
import type { Measurer } from "./ports.js";
import type { RouteRefinement } from "./inspect-routes.js";
import { createRouteInspector } from "./inspect-routes.js";
import { resolveMeasured } from "./resolve-measured.js";
import { placeAnnotations } from "./stages/placement.js";
import { check } from "./stages/report.js";
import { refine } from "./stages/refine.js";
import { atWidth } from "./width.js";

export function safeSketch(
  source: SourceMap,
  graph: LayoutGraph,
  original: LayoutResult,
  candidate: LayoutResult,
  measurer: Measurer,
  refinement?: RouteRefinement,
): boolean {
  const inspect = createRouteInspector(
    source,
    graph,
    original,
    measurer,
    refinement,
  );
  return (
    !inspect(candidate).length &&
    !addsCrossings(source, graph, original, candidate, measurer, refinement)
  );
}

function addsCrossings(
  source: SourceMap,
  graph: LayoutGraph,
  original: LayoutResult,
  candidate: LayoutResult,
  measurer: Measurer,
  refinement?: RouteRefinement,
): boolean {
  const resolved = (result: LayoutResult) =>
    placeAnnotations(resolveMeasured(source, graph, result, measurer));
  const before = resolved(original);
  const after = resolved(candidate);
  const report = check(source, after);
  if (
    report.constraints.some(
      (constraint) => constraint.strength === "required" && !constraint.holds,
    )
  )
    return true;
  if (report.crossings.count > check(source, before).crossings.count)
    return true;
  if (refinement) {
    const narrow = (result: typeof before) =>
      refine(result, atWidth(refinement.measurer, result, refinement.widthEm));
    if (
      check(source, narrow(after)).crossings.count >
      check(source, narrow(before)).crossings.count
    )
      return true;
  }
  return false;
}
