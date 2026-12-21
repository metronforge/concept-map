import type { SketchGeometry } from "./sketch-geometry.js";
import type { LayoutProblem } from "./problem.js";
import type { LayoutResult } from "./types.js";
import type { RecordSketchConflict } from "./relations/sketch-order.js";
import { sketchPlacements } from "./relations/sketch-placement.js";
import { routeMoved } from "./route/channel-moved.js";
import {
  routeLayout,
  routeBounds,
  type ChannelGraph,
} from "./route/channel-layout.js";
import { bendCount } from "./sketch-bends.js";
import { sketchOrder } from "./sketch-agreement.js";

/** Route cross-axis proposals that separate the reachable occupied extents. */
export function placementRoutes(
  problem: LayoutProblem,
  graph: ChannelGraph & { geometry: SketchGeometry },
  original: LayoutResult,
  record?: RecordSketchConflict,
) {
  const rerouted = routeLayout(
    graph,
    original,
    original.nodes,
    routeBounds(original.nodes),
  );
  const candidates = sketchPlacements(
    problem,
    original,
    record,
    graph.geometry,
  ).flatMap((nodes) => sketchRoutes(problem, graph, original, nodes));
  return [rerouted, ...candidates];
}

export function sketchRoutes(
  problem: LayoutProblem,
  graph: ChannelGraph,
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
