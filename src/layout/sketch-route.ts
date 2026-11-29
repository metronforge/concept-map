import { sketchOrder, translatedPinDistance } from "./sketch-agreement.js";
import type { SourceMap } from "../schema.js";
import type { LayoutProblem } from "./problem.js";
import type { LayoutGraph, LayoutResult } from "./types.js";
import type { Measurer } from "./ports.js";
import type { RouteRefinement } from "./inspect-routes.js";
import { sketchPlacements } from "./relations/sketch-placement.js";
import { routeMoved } from "./route/channel-moved.js";
import { routeLayout } from "./route/channel-layout.js";
import { resolveMeasured } from "./resolve-measured.js";
import { placeAnnotations } from "./stages/placement.js";
import { checkHard } from "./stages/hard-check.js";
import { resolvedBends, bendCount } from "./sketch-bends.js";
import { safeSketch } from "./sketch-safety.js";
export { safeSketch } from "./sketch-safety.js";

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
  const placed = choosePlacement(
    source,
    problem,
    graph,
    original,
    measurer,
    refinement,
  );
  const draw = (result: LayoutResult) =>
    placeAnnotations(resolveMeasured(source, graph, result, measurer));
  const before = draw(placed);
  const options = { measureLabel: measurer };
  const initial = checkHard(source, before, options);
  let best = placed;
  let hard = initial.hard;
  const routes = detours(problem, graph, placed, initial.lines.boxes);
  for (const candidate of routes) {
    const after = draw(candidate);
    // A wider first pass enlarges boxes when layout remeasures at a given width.
    if (after.viewBox[0] > before.viewBox[0]) continue;
    const defects = checkHard(source, after, options).hard;
    if (
      defects < hard &&
      resolvedBends(after) <= resolvedBends(before) &&
      safeSketch(source, graph, placed, candidate, measurer, refinement)
    ) {
      best = candidate;
      hard = defects;
    }
  }
  return best;
}

function choosePlacement(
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
  const bends = (result: LayoutResult) =>
    resolvedBends(resolveMeasured(source, graph, result, measurer));
  const originalBends = bends(original);
  return [rerouted, ...candidates].reduce<LayoutResult>((best, option) => {
    if (!option) return best;
    const orderGain =
      sketchOrder(problem, option.nodes) - sketchOrder(problem, best.nodes);
    return !meritsSketchCheck(problem, orderGain, best, option) ||
      !safeSketch(source, graph, original, option, measurer, refinement) ||
      bends(option) >
        Math.min(originalBends, bends(best) + (orderGain > 0 ? 4 : 0))
      ? best
      : option;
  }, original);
}
/** A side shared by both ends can take an arrow around an intervening box. */
function* detours(
  problem: LayoutProblem,
  graph: LayoutGraph,
  placed: LayoutResult,
  contacts: ReturnType<typeof checkHard>["lines"]["boxes"],
) {
  if (!contacts.length) return;
  for (const edge of graph.edges) {
    if (
      !contacts.some((c) => c.band === "defect" && c.b === `line:${edge.id}`) ||
      problem.constraints.some((h) => h.kind === "side" && h.edge === edge.id)
    )
      continue;
    for (const side of ["right", "left", "top", "bottom"] as const) {
      const route = routeLayout(
        { ...graph, edges: [edge] },
        placed,
        placed.nodes,
        routeBounds(placed.nodes),
        { [edge.id]: { from: side, to: side } },
      );
      if (route) yield route;
    }
  }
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
    if (pins.size > 1) {
      const facing = routeMoved(graph, original, nodes, bounds, pins);
      routes.push(facing);
      // Perpendicular ports can remove a bend between diagonally separated boxes.
      if (
        facing &&
        bendCount(facing) > bendCount(original) &&
        sketchOrder(problem, nodes) > sketchOrder(problem, original.nodes)
      )
        routes.push(routeMoved(graph, original, nodes, bounds, pins, true));
    }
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
function routeBounds(nodes: LayoutResult["nodes"]): [number, number] {
  const boxes = Object.values(nodes);
  return [0, 1].map(
    (axis) => Math.max(...boxes.map((box) => box[axis] + box[axis + 2])) + 20,
  ) as [number, number];
}
