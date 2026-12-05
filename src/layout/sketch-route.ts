import { viewport } from "../schema/viewport.js";
import type { RecordSketchConflict } from "./relations/sketch-order.js";
import { needsWidthPass } from "./width.js";
import { sketchOrder, meritsSketchCheck } from "./sketch-agreement.js";
import type { ResolvedMap, SourceMap } from "../schema.js";
import type { LayoutProblem } from "./problem.js";
import type { LayoutGraph, LayoutResult } from "./types.js";
import type { Measurer } from "./ports.js";
import type { RouteRefinement } from "./inspect-routes.js";
import { sketchPlacements } from "./relations/sketch-placement.js";
import { shortenSketchRoutes } from "./sketch-returns.js";
import { routeMoved } from "./route/channel-moved.js";
import { routeLayout, routeBounds } from "./route/channel-layout.js";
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
  sizingWidthEm?: number,
  record?: RecordSketchConflict,
): LayoutResult {
  const checks = {
    draw: (result: LayoutResult) =>
      resolveMeasured(source, graph, result, measurer),
    safe: (base: LayoutResult, route: LayoutResult) =>
      safeSketch(source, graph, base, route, measurer, refinement),
  };
  const placed = choosePlacement(
    problem,
    graph,
    original,
    checks,
    sizingWidthEm,
    record,
  );
  return chooseDetour(source, problem, graph, placed, measurer, checks);
}

function chooseDetour(
  source: SourceMap,
  problem: LayoutProblem,
  graph: LayoutGraph,
  placed: LayoutResult,
  measurer: Measurer,
  checks: SketchChecks,
): LayoutResult {
  const draw = (result: LayoutResult) => placeAnnotations(checks.draw(result));
  const before = draw(placed);
  const options = { measureLabel: measurer };
  const initial = checkHard(source, before, options);
  let best = placed;
  let hard = initial.hard;
  const routes = detours(problem, graph, placed, initial.lines.boxes);
  for (const candidate of routes) {
    const after = draw(candidate);
    // A wider first pass enlarges boxes when layout remeasures at a given width.
    if (viewport(after.viewBox)[2] > viewport(before.viewBox)[2]) continue;
    const defects = checkHard(source, after, options).hard;
    if (
      defects < hard &&
      resolvedBends(after) <= resolvedBends(before) &&
      checks.safe(placed, candidate)
    ) {
      best = candidate;
      hard = defects;
    }
  }
  return best;
}
interface SketchChecks {
  draw(result: LayoutResult): ResolvedMap;
  safe(base: LayoutResult, route: LayoutResult): boolean;
}

function choosePlacement(
  problem: LayoutProblem,
  graph: LayoutGraph,
  original: LayoutResult,
  { draw, safe }: SketchChecks,
  sizingWidthEm?: number,
  record?: RecordSketchConflict,
): LayoutResult {
  const candidates = placementRoutes(problem, graph, original, record);
  const bends = (result: LayoutResult) => resolvedBends(draw(result));
  const originalBends = bends(original);
  let best = original;
  for (const option of candidates) {
    if (!option) continue;
    const gain =
      sketchOrder(problem, option.nodes) - sketchOrder(problem, best.nodes);
    if (
      meritsSketchCheck(problem, gain, best, option) &&
      bends(option) <=
        Math.min(originalBends, bends(best) + (gain > 0 ? 4 : 0)) &&
      safe(original, option)
    )
      best = option;
  }
  // Align return ports on the final box sizes. A sizing pass only estimates text width.
  if (sizingWidthEm !== undefined && needsWidthPass(draw(best), sizingWidthEm))
    return best;
  return shortenSketchRoutes(
    problem,
    graph,
    original,
    best,
    candidates,
    bends,
    safe,
  );
}

function placementRoutes(
  problem: LayoutProblem,
  graph: LayoutGraph,
  original: LayoutResult,
  record?: RecordSketchConflict,
) {
  const rerouted = routeLayout(
    graph,
    original,
    original.nodes,
    routeBounds(original.nodes),
  );
  const candidates = sketchPlacements(problem, original, record).flatMap(
    (nodes) => sketchRoutes(problem, graph, original, nodes),
  );
  return [rerouted, ...candidates];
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
