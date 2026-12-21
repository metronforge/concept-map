import { sketchChannels } from "./route/channel-attachments.js";
import { viewport } from "../schema/viewport.js";
import type { RecordSketchConflict } from "./relations/sketch-order.js";
import { needsWidthPass } from "./width.js";
import { sketchOrder, meritsSketchCheck } from "./sketch-agreement.js";
import type { SourceMap } from "../schema.js";
import type { LayoutProblem } from "./problem.js";
import type { LayoutGraph, LayoutResult } from "./types.js";
import type { Measurer } from "./ports.js";
import type { RouteRefinement } from "./inspect-routes.js";
import { nodeTextAt } from "./measured-node-text.js";
import { sketchGeometry, type SketchGeometry } from "./sketch-geometry.js";
import { placementRoutes } from "./sketch-placement-routes.js";
import { shortenSketchRoutes } from "./sketch-returns.js";
import {
  routeLayout,
  routeBounds,
  type ChannelGraph,
} from "./route/channel-layout.js";
import { routeDrawings, type RouteDrawings } from "./route-drawings.js";
import { placeAnnotations } from "./stages/placement.js";
import { checkPlacement } from "./sketch-report.js";
import { placementHard } from "./stages/visit-contacts.js";
import { resolvedBends } from "./sketch-bends.js";
import { feasibleStart, measuredSketchSafety } from "./sketch-safety.js";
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
  const routes = routeDrawings(source, graph, original, measurer, refinement);
  return chooseSketch(routes, problem, sizingWidthEm, record);
}

export function chooseSketch(
  routes: RouteDrawings,
  problem: LayoutProblem,
  sizingWidthEm?: number,
  record?: RecordSketchConflict,
) {
  const { source, measurer } = routes;
  return chooseMeasuredSketch(
    routes,
    problem,
    sketchGeometry(source, nodeTextAt(source, measurer)),
    sizingWidthEm,
    record,
  );
}

export function chooseMeasuredSketch(
  drawings: RouteDrawings,
  problem: LayoutProblem,
  geometry: SketchGeometry,
  sizingWidthEm?: number,
  record?: RecordSketchConflict,
) {
  const routes = {
    ...drawings,
    graph: {
      ...drawings.graph,
      geometry,
      tracks: sketchChannels((r) => drawings.draw(r).raw),
    },
  };
  const safe = measuredSketchSafety(routes, geometry.textAt);
  const candidates = placementRoutes(
    problem,
    routes.graph,
    routes.original,
    record,
  );
  const placed = choosePlacement(
    routes,
    problem,
    safe,
    candidates,
    sizingWidthEm,
  );
  return chooseDetour(routes, problem, placed, safe);
}

function chooseDetour(
  { source, graph, measurer, resolve, winners }: RouteDrawings,
  problem: LayoutProblem,
  placed: LayoutResult,
  safe: ReturnType<typeof measuredSketchSafety>,
): LayoutResult {
  const draw = (result: LayoutResult) => placeAnnotations(resolve(result));
  let before = draw(placed);
  const options = { measureLabel: measurer };
  const initial = checkPlacement(source, before, options);
  let best = placed;
  let repair = !safe.feasible(placed);
  let hard = placementHard(initial);
  const routes = detours(problem, graph, placed, initial.lines.boxes);
  for (const candidate of routes) {
    const after = draw(candidate);
    // A wider first pass enlarges boxes when layout remeasures at a given width.
    if (!repair && viewport(after.viewBox)[2] > viewport(before.viewBox)[2])
      continue;
    const defects = placementHard(checkPlacement(source, after, options));
    if (
      (repair ||
        (defects < hard && resolvedBends(after) <= resolvedBends(before))) &&
      safe(best, candidate)
    ) {
      if (repair) before = after;
      repair = false;
      best = candidate;
      winners.push(["detour", best]);
      hard = defects;
    }
  }
  return best;
}

function choosePlacement(
  { graph, original, resolve: draw, winners }: RouteDrawings,
  problem: LayoutProblem,
  safe: ReturnType<typeof measuredSketchSafety>,
  candidates: (LayoutResult | null)[],
  sizingWidthEm?: number,
): LayoutResult {
  const start = feasibleStart(original, candidates, safe, winners);
  if (!start) return original;
  const bends = (result: LayoutResult) => resolvedBends(draw(result));
  const originalBends = bends(start);
  let best = start;
  for (const option of candidates) {
    if (!option) continue;
    const gain =
      sketchOrder(problem, option.nodes) - sketchOrder(problem, best.nodes);
    if (
      meritsSketchCheck(problem, gain, best, option) &&
      bends(option) <=
        Math.min(originalBends, bends(best) + (gain > 0 ? 4 : 0)) &&
      safe(best, option)
    ) {
      best = option;
      winners.push(["placement", best]);
    }
  }
  // Align return ports on the final box sizes. A sizing pass only estimates text width.
  if (sizingWidthEm !== undefined && needsWidthPass(draw(best), sizingWidthEm))
    return best;
  return shortenSketchRoutes(
    problem,
    graph,
    start,
    best,
    candidates,
    bends,
    safe,
    winners,
  );
}

/** A side shared by both ends can take an arrow around an intervening box. */
function* detours(
  problem: LayoutProblem,
  graph: ChannelGraph,
  placed: LayoutResult,
  contacts: ReturnType<typeof checkPlacement>["lines"]["boxes"],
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
