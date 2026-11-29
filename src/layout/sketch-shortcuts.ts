import type { LayoutBox, LayoutGraph, LayoutResult } from "./types.js";
import { routeBounds, routeLayout } from "./route/channel-layout.js";

function* portPairs(from: LayoutBox, to: LayoutBox) {
  const right = 2 * from[0] + from[2] < 2 * to[0] + to[2];
  const down = 2 * from[1] + from[3] < 2 * to[1] + to[3];
  yield {
    from: down ? "bottom" : "top",
    to: right ? "left" : "right",
  } as const;
  yield {
    from: right ? "right" : "left",
    to: down ? "top" : "bottom",
  } as const;
  for (const side of ["top", "right", "bottom", "left"] as const)
    yield { from: side, to: side };
}

function* shortcuts(graph: LayoutGraph, current: LayoutResult) {
  const bounds = routeBounds(current.nodes);
  for (const edge of graph.edges) {
    if (current.edges[edge.id].points.length < 4) continue;
    for (const pair of portPairs(
      current.nodes[edge.from],
      current.nodes[edge.to],
    )) {
      const route = routeLayout(
        { ...graph, edges: [edge] },
        current,
        current.nodes,
        bounds,
        {
          [edge.id]: pair,
        },
      );
      if (route) yield route;
    }
  }
}

/** Keep at most two single-arrow changes on the cheapest safe order gain. */
export function shortenArrows(
  graph: LayoutGraph,
  candidate: LayoutResult,
  cap: number,
  bends: (route: LayoutResult) => number,
  safe: (base: LayoutResult, route: LayoutResult) => boolean,
) {
  let current = candidate;
  for (let step = 0; step < 2; step++) {
    let best = current;
    let count = bends(current);
    for (const option of shortcuts(graph, current)) {
      const turns = bends(option);
      if (turns < count && safe(current, option)) {
        best = option;
        count = turns;
      }
    }
    if (count <= cap) return best;
    if (best === current) break;
    current = best;
  }
  return null;
}
