import { sketchOrder, translatedPinDistance } from "./sketch-agreement.js";
import type { SourceMap } from "../schema.js";
import type { LayoutProblem } from "./problem.js";
import type { LayoutGraph, LayoutResult } from "./types.js";
import type { Measurer } from "./ports.js";
import type { RouteRefinement } from "./inspect-routes.js";
import { sketchPlacements } from "./relations/sketch-placement.js";
import { routeMoved } from "./route/channel-moved.js";
import { routeLayout } from "./route/channel-layout.js";
import { createRouteInspector } from "./inspect-routes.js";
import { resolveMeasured } from "./resolve-measured.js";
import { placeAnnotations } from "./stages/placement.js";
import { check } from "./stages/report.js";
import { checkConstraints } from "./stages/constraints.js";
import { refine } from "./stages/refine.js";
import { atWidth } from "./width.js";
import { polylines } from "./stages/paths.js";

/** Keep sketch order gains with at most four extra bends and no new hard
 * contacts or crossings, before and after width refinement. */
export function routeSketch(
  source: SourceMap,
  problem: LayoutProblem,
  graph: LayoutGraph,
  original: LayoutResult,
  measurer: Measurer,
  refinement?: RouteRefinement,
): LayoutResult {
  const rerouted = routeLayout(
    graph,
    original,
    original.nodes,
    routeBounds(original.nodes),
  );
  const candidates = sketchPlacements(problem, original).flatMap((nodes) =>
    sketchRoutes(problem, graph, original, nodes),
  );
  const originalBends = resolvedBends(source, graph, original, measurer);
  return [rerouted, ...candidates].reduce<LayoutResult>((best, option) => {
    if (!option) return best;
    const orderGain =
      sketchOrder(problem, option.nodes) - sketchOrder(problem, best.nodes);
    return !meritsSketchCheck(problem, orderGain, best, option) ||
      !safeSketch(source, graph, original, option, measurer, refinement) ||
      resolvedBends(source, graph, option, measurer) >
        Math.min(
          originalBends,
          resolvedBends(source, graph, best, measurer) +
            (orderGain > 0 ? 4 : 0),
        )
      ? best
      : option;
  }, original);
}
export function sketchRoutes(
  problem: LayoutProblem,
  graph: LayoutGraph,
  original: LayoutResult,
  nodes: LayoutResult["nodes"] | null,
): (LayoutResult | null)[] {
  if (!nodes) return [];
  const bounds = routeBounds(nodes);
  const routes = [
    routeMoved(graph, original, nodes, bounds),
    routeLayout(graph, original, nodes, bounds),
  ];
  // Engine ports can face away from neighbours after a sketch reorders boxes.
  if (!problem.constraints.some((hint) => hint.kind === "side")) {
    const pins = new Set(
      problem.constraints.flatMap((hint) =>
        hint.kind === "pin" ? [hint.node] : [],
      ),
    );
    if (pins.size > 1)
      routes.push(routeMoved(graph, original, nodes, bounds, pins));
  }
  return routes;
}
function meritsSketchCheck(
  problem: LayoutProblem,
  orderGain: number,
  best: LayoutResult,
  option: LayoutResult,
): boolean {
  const bends = bendCount(option);
  const bestBends = bendCount(best);
  return (
    (orderGain >= 0 && bends < bestBends) ||
    (orderGain > 0 && bends <= bestBends + 4) ||
    (orderGain === 0 &&
      bends === bestBends &&
      translatedPinDistance(problem, option) <
        translatedPinDistance(problem, best))
  );
}
function resolvedBends(
  source: SourceMap,
  graph: LayoutGraph,
  result: LayoutResult,
  measurer: Measurer,
): number {
  const resolved = resolveMeasured(source, graph, result, measurer);
  return Object.values(resolved.edges).reduce((total, edge) => {
    for (const points of polylines(edge.path))
      for (let i = 1; i < points.length - 1; i++) {
        const [a, b, c] = [points[i - 1], points[i], points[i + 1]];
        const ux = b[0] - a[0],
          uy = b[1] - a[1];
        const vx = c[0] - b[0],
          vy = c[1] - b[1];
        if (Math.abs(ux * vy - uy * vx) > 1e-7 || ux * vx + uy * vy < 0)
          total++;
      }
    return total;
  }, 0);
}

function bendCount(result: LayoutResult): number {
  return Object.values(result.edges).reduce((total, { points }) => {
    for (let i = 1; i < points.length - 1; i++) {
      const [a, b, c] = [points[i - 1], points[i], points[i + 1]];
      const ux = b[0] - a[0],
        uy = b[1] - a[1];
      const vx = c[0] - b[0],
        vy = c[1] - b[1];
      if (Math.abs(ux * vy - uy * vx) > 1e-7 || ux * vx + uy * vy < 0) total++;
    }
    return total;
  }, 0);
}

function routeBounds(nodes: LayoutResult["nodes"]): [number, number] {
  const boxes = Object.values(nodes);
  return [0, 1].map(
    (axis) => Math.max(...boxes.map((box) => box[axis] + box[axis + 2])) + 20,
  ) as [number, number];
}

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
