import type { LayoutProblem } from "./problem.js";
import type { Winner } from "./route-drawings.js";
import { shortenArrows } from "./sketch-shortcuts.js";
import { sketchOrder } from "./sketch-agreement.js";
import { feasibleStart, type sketchSafety } from "./sketch-safety.js";
import type { LayoutGraph, LayoutPoint, LayoutResult } from "./types.js";
import { routeBounds, routeLayout } from "./route/channel-layout.js";

/** Try one straight return at a time through the overlap of its two boxes. */
function* alignedReturns(graph: LayoutGraph, placed: LayoutResult) {
  const bounds = routeBounds(placed.nodes);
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

function fewestBends(
  routes: LayoutResult[],
  bends: (result: LayoutResult) => number,
) {
  return routes.sort((a, b) => bends(a) - bends(b))[0];
}

export function shortenSketchRoutes(
  problem: LayoutProblem,
  graph: LayoutGraph,
  original: LayoutResult,
  placed: LayoutResult,
  candidates: (LayoutResult | null)[],
  bends: (result: LayoutResult) => number,
  safe: ReturnType<typeof sketchSafety>,
  winners: Winner[] = [],
): LayoutResult {
  const start = feasibleStart(placed, candidates, safe, winners);
  if (!start) return placed;
  // An existing proposal may fix a side. Never generate new ports for it.
  if (problem.constraints.some((hint) => hint.kind === "side")) return start;
  let best = start;
  const repairable: LayoutResult[] = [];
  const originalBends = bends(start === placed ? original : start);
  const cap = () => Math.min(originalBends, bends(best) + 4);
  const improvesOrder = (route: LayoutResult) =>
    sketchOrder(problem, route.nodes) > sketchOrder(problem, best.nodes);
  const accepts = (candidate: LayoutResult, route: LayoutResult) =>
    bends(route) <= cap() && safe(candidate, route) && safe(best, route);
  for (const candidate of candidates) {
    if (!candidate || !improvesOrder(candidate)) continue;
    const excess = bends(candidate) - cap();
    if (excess <= 0 || !safe(best, candidate)) continue;
    if (excess <= 4) repairable.push(candidate);
    for (const route of alignedReturns(graph, candidate)) {
      if (!accepts(candidate, route)) continue;
      best = route;
      winners.push(["return", best]);
      break;
    }
  }
  const cheapest = fewestBends(repairable.filter(improvesOrder), bends);
  const route = cheapest && shortenArrows(graph, cheapest, cap(), bends, safe);
  if (!route || !safe(best, route)) return best;
  winners.push(["shortcut", route]);
  return route;
}
