import type { SourceMap } from "../schema.js";
import type { LayoutProblem } from "./problem.js";
import type { LayoutGraph, LayoutResult } from "./types.js";
import type { Measurer } from "./ports.js";
import type { RouteRefinement } from "./inspect-routes.js";
import { sketchPlacement } from "./relations/sketch-placement.js";
import { routeMoved } from "./route/channel-moved.js";
import { createRouteInspector } from "./inspect-routes.js";
import { resolveMeasured } from "./resolve-measured.js";
import { placeAnnotations } from "./stages/placement.js";
import { check } from "./stages/report.js";
import { checkConstraints } from "./stages/constraints.js";
import { refine } from "./stages/refine.js";
import { atWidth } from "./width.js";

/** Keep an ELK sketch move only when its rerouted drawing adds no hard
 * contacts or crossings, before and after width refinement. */
export function routeSketch(
  source: SourceMap,
  problem: LayoutProblem,
  graph: LayoutGraph,
  original: LayoutResult,
  measurer: Measurer,
  refinement?: RouteRefinement,
): LayoutResult {
  const nodes = sketchPlacement(problem, original);
  if (!nodes) return original;
  const boxes = Object.values(nodes);
  const bounds: [number, number] = [0, 1].map(
    (axis) => Math.max(...boxes.map((box) => box[axis] + box[axis + 2])) + 20,
  ) as [number, number];
  const candidate = routeMoved(graph, original, nodes, bounds);
  if (!candidate) return original;
  const inspect = createRouteInspector(
    source,
    graph,
    original,
    measurer,
    refinement,
  );
  if (inspect(candidate).length) return original;
  return addsCrossings(source, graph, original, candidate, measurer, refinement)
    ? original
    : candidate;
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
  if (
    checkConstraints(source, after).some(
      (constraint) => constraint.strength === "required" && !constraint.holds,
    )
  )
    return true;
  if (
    check(source, after).crossings.count > check(source, before).crossings.count
  )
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
