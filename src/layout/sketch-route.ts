import type { SourceMap } from "../schema.js";
import type { LayoutProblem } from "./problem.js";
import type { LayoutGraph, LayoutResult } from "./types.js";
import type { Measurer } from "./ports.js";
import type { RouteRefinement } from "./inspect-routes.js";
import { sketchPlacement } from "./relations/sketch-placement.js";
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
  const placements = [
    sketchPlacement(problem, original, undefined, false),
    sketchPlacement(problem, original, 0),
  ];
  const rerouted = routeLayout(
    graph,
    original,
    original.nodes,
    routeBounds(original.nodes),
  );
  const candidates = placements.flatMap((nodes) =>
    sketchRoutes(graph, original, nodes),
  );
  return [rerouted, ...candidates].reduce<LayoutResult>((best, option) => {
    const improvesOrder =
      option &&
      sketchOrder(problem, option.nodes) > sketchOrder(problem, best.nodes);
    return !option ||
      !meritsSketchCheck(problem, best, option) ||
      !safeSketch(source, graph, original, option, measurer, refinement) ||
      resolvedBends(source, graph, option, measurer) >
        resolvedBends(source, graph, best, measurer) + (improvesOrder ? 4 : 0)
      ? best
      : option;
  }, original);
}
function sketchRoutes(
  graph: LayoutGraph,
  original: LayoutResult,
  nodes: LayoutResult["nodes"] | null,
): (LayoutResult | null)[] {
  if (!nodes) return [];
  const bounds = routeBounds(nodes);
  return [
    routeMoved(graph, original, nodes, bounds),
    routeLayout(graph, original, nodes, bounds),
  ];
}
function meritsSketchCheck(
  problem: LayoutProblem,
  best: LayoutResult,
  option: LayoutResult,
): boolean {
  const bends = bendCount(option);
  const bestBends = bendCount(best);
  return (
    bends < bestBends ||
    (bends <= bestBends + 4 &&
      sketchOrder(problem, option.nodes) > sketchOrder(problem, best.nodes))
  );
}
function sketchOrder(
  problem: LayoutProblem,
  nodes: LayoutResult["nodes"],
): number {
  const direction = problem.constraints.find((c) => c.kind === "direction");
  const cross = direction?.direction === "right" ? 1 : 0;
  const rank = 1 - cross;
  const pins = problem.constraints.filter(
    (c): c is Extract<typeof c, { kind: "pin" }> =>
      c.kind === "pin" && c.strength === "preferred",
  );
  let matching = 0;
  for (const [index, first] of pins.entries())
    for (const second of pins.slice(index + 1)) {
      if (first.position[rank] !== second.position[rank]) continue;
      const hand = Math.sign(first.position[cross] - second.position[cross]);
      const a = nodes[first.node];
      const b = nodes[second.node];
      const drawn = Math.sign(
        a[cross] + a[cross + 2] / 2 - b[cross] - b[cross + 2] / 2,
      );
      if (hand && hand === drawn) matching++;
    }
  return matching;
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

function safeSketch(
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
