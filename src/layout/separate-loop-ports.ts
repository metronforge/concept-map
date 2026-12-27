import type { LayoutGraph, LayoutResult, LayoutRoute } from "./types.js";

type Axis = 0 | 1;

interface Loop {
  id: string;
  route: LayoutRoute;
  across: Axis;
  depth: number;
}

function repeatedPorts(graph: LayoutGraph, result: LayoutResult) {
  const groups = new Map<string, Loop[]>();
  for (const { id, from, to } of graph.edges) {
    if (from !== to) continue;
    const route = result.edges[id];
    if (route.points.length !== 4) continue;
    const [start, bend, corner, end] = route.points;
    const across = start[0] === bend[0] ? 0 : 1;
    const outward = across === 0 ? 1 : 0;
    const delta = bend[outward] - start[outward];
    if (
      !delta ||
      start[across] !== bend[across] ||
      end[across] !== corner[across] ||
      start[outward] !== end[outward] ||
      bend[outward] !== corner[outward]
    )
      continue;
    const key = JSON.stringify([from, start, end, Math.sign(delta)]);
    const group = groups.get(key) ?? [];
    group.push({ id, route, across, depth: Math.abs(delta) });
    groups.set(key, group);
  }
  return [...groups.values()].filter((group) => group.length > 1);
}

/** The engine reserved separate label lanes. Give the longer loops wider
 * mouths so they can reach their own lanes without tracing the shorter ones. */
export function separateLoopPorts(
  graph: LayoutGraph,
  result: LayoutResult,
): LayoutResult {
  const groups = repeatedPorts(graph, result);
  if (!groups.length) return result;
  const edges = { ...result.edges };
  for (const loops of groups) {
    loops.sort((a, b) => a.depth - b.depth);
    loops.forEach(({ id, route, across }, i) => {
      const span = route.points[3][across] - route.points[0][across];
      const offset = (span * i) / (2 * loops.length);
      const points = route.points.map((point, j) => {
        const next: typeof point = [...point];
        next[across] += j < 2 ? -offset : offset;
        return next;
      });
      edges[id] = { ...route, points };
    });
  }
  return { ...result, edges };
}
