import { shape, rim } from "../schema/outline.js";
import type { SourceMap } from "../schema.js";
import type { LayoutPoint, LayoutResult } from "./types.js";

/** Connect the engine's box port to its nearest outline point. Retain the
 * box port as a bend so the incoming segment cannot cross the interior. */
export function attachOutlines(map: SourceMap, result: LayoutResult) {
  if (!map.kinds) return result;
  const edges = { ...result.edges };
  for (const [id, edge] of Object.entries(map.edges)) {
    const route = edges[id],
      points = route.points.slice();
    for (const end of ["from", "to"] as const) {
      const node = edge[end],
        s = shape(map, map.nodes[node]);
      if (!s) continue;
      const first = end === "from";
      const p = points[first ? 0 : points.length - 1];
      const q: LayoutPoint = rim(s, result.nodes[node], p, true);
      if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-7) {
        if (first) points.unshift(q);
        else points.push(q);
      }
    }
    edges[id] = { ...route, points };
  }
  return { ...result, edges };
}
