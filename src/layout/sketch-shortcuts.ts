import type { LayoutBox, LayoutEdge, LayoutResult } from "./types.js";
import { shifted, validTracks } from "./route/channel-spacing.js";
import {
  routeBounds,
  routeLayout,
  type ChannelGraph,
} from "./route/channel-layout.js";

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

/** A label outside the top or left edge translates every pin. Try the
 * smallest whole-unit shift of the middle track that fits it. Check
 * both turns and every obstacle again before using the alternative. */
function fitLabel(
  tracks: ChannelGraph["tracks"],
  { id, label }: LayoutEdge,
): ChannelGraph["tracks"] {
  if (!tracks || !label) return tracks;
  return (problem, assemble) => {
    const route = tracks(problem, assemble);
    const edge = route?.edges[id];
    if (!edge?.label || edge.points.length !== 4) return route;
    const { points } = edge;
    const axis = points[1][0] === points[2][0] ? 0 : 1;
    const half = (axis ? label.height : label.width) / 2;
    const move = Math.ceil(half - edge.label[axis]);
    if (move <= 0) return route;
    const old = { id, points };
    const next = [shifted(old, [[1, axis, points[1][axis] + move]])];
    if (!validTracks(problem, [old], next)) return route;
    // Shifting both turns can change which run is longest and gets the label.
    const fitted = assemble(next);
    return fitted && fitted.edges[id].label![axis] >= half ? fitted : route;
  };
}

function* shortcuts(graph: ChannelGraph, current: LayoutResult) {
  const bounds = routeBounds(current.nodes);
  for (const edge of graph.edges) {
    if (current.edges[edge.id].points.length < 4) continue;
    const tracks = fitLabel(graph.tracks, edge);
    for (const pair of portPairs(
      current.nodes[edge.from],
      current.nodes[edge.to],
    )) {
      const route = routeLayout(
        { ...graph, tracks, edges: [edge] },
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
  graph: ChannelGraph,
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
      if (turns < count && safe(best, option)) {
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
