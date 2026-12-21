import type { Constraint } from "./problem.js";
import type { LayoutGraph, LayoutResult } from "./types.js";
import { rerouteMovedEdges } from "./moved-routes.js";
import { routeMoved } from "./route/channel-moved.js";
import { chooseRoute } from "./route/choose-route.js";
import type { InspectRoutes } from "./same-rank-outcome.js";

/** Reroute the arrows of moved boxes: channel routing first, a stretched
 * route when channels fail, each checked by the route inspector. */
export function routeAligned(
  graph: LayoutGraph,
  original: LayoutResult,
  nodes: LayoutResult["nodes"],
  lanes: LayoutResult["lanes"],
  constraints: Constraint[],
  inspect: InspectRoutes,
) {
  const stretch = () =>
    withLanes(rerouteMovedEdges(graph, original, nodes, constraints), lanes);
  const stretched = stretch();
  if (stretched === original) return { result: original, conflicts: [] };
  const pinned = new Set(
    constraints.flatMap((c) =>
      c.kind === "pin" && c.strength === "required" ? [c.node] : [],
    ),
  );
  const channel = routeMoved(
    graph,
    original,
    nodes,
    routeBounds(nodes),
    pinned,
    false,
    constraints,
  );
  const routed = channel ? withLanes(channel, lanes) : null;
  return chooseRoute(routed, () => stretched, inspect);
}

function routeBounds(nodes: LayoutResult["nodes"]): [number, number] {
  const boxes = Object.values(nodes);
  return [
    Math.max(...boxes.map((box) => box[0] + box[2])) + 20,
    Math.max(...boxes.map((box) => box[1] + box[3])) + 20,
  ];
}

function withLanes(result: LayoutResult, lanes: LayoutResult["lanes"]) {
  const changed = Object.entries(lanes).some(([id, box]) =>
    box.some((coordinate, axis) => coordinate !== result.lanes[id][axis]),
  );
  return changed ? { ...result, lanes } : result;
}
