import type { LayoutProblem } from "./problem.js";
import { sketchOrder } from "./sketch-agreement.js";
import type { LayoutGraph, LayoutPoint, LayoutResult } from "./types.js";
import { routeBounds, routeLayout } from "./route/channel-layout.js";

/** Try one straight return at a time through the overlap of its two boxes. */
function* alignedReturns(
  graph: LayoutGraph,
  placed: LayoutResult,
  bounds: LayoutPoint,
) {
  const rank = graph.direction === "right" ? 0 : 1;
  const cross = 1 - rank;
  for (const edge of graph.edges) {
    const from = placed.nodes[edge.from];
    const to = placed.nodes[edge.to];
    const end = to[rank] + to[rank + 2];
    if (from[rank] <= end) continue;
    const lo = Math.max(from[cross], to[cross]);
    const hi = Math.min(
      from[cross] + from[cross + 2],
      to[cross] + to[cross + 2],
    );
    if (lo >= hi) continue;
    const mid = (lo + hi) / 2;
    const points: LayoutPoint[] =
      rank === 1
        ? [
            [mid, from[rank]],
            [mid, end],
          ]
        : [
            [from[rank], mid],
            [end, mid],
          ];
    const edges = { ...placed.edges, [edge.id]: { points } };
    const route = routeLayout(
      { ...graph, edges: [edge] },
      { ...placed, edges },
      placed.nodes,
      bounds,
    );
    if (route) yield route;
  }
}

export function shortenReturns(
  problem: LayoutProblem,
  graph: LayoutGraph,
  original: LayoutResult,
  placed: LayoutResult,
  candidates: (LayoutResult | null)[],
  bends: (result: LayoutResult) => number,
  safe: (base: LayoutResult, route: LayoutResult) => boolean,
): LayoutResult {
  if (problem.constraints.some((hint) => hint.kind === "side")) return placed;
  let best = placed;
  const originalBends = bends(original);
  for (const candidate of candidates) {
    if (
      !candidate ||
      sketchOrder(problem, candidate.nodes) <= sketchOrder(problem, best.nodes)
    )
      continue;
    const cap = Math.min(originalBends, bends(best) + 4);
    if (bends(candidate) <= cap || !safe(original, candidate)) continue;
    for (const route of alignedReturns(
      graph,
      candidate,
      routeBounds(candidate.nodes),
    )) {
      if (
        bends(route) <= cap &&
        safe(candidate, route) &&
        safe(best, route) &&
        safe(original, route)
      ) {
        best = route;
        break;
      }
    }
  }
  return best;
}
