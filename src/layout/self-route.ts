import type {
  LayoutBox,
  LayoutPoint,
  LayoutGraph,
  LayoutResult,
  LayoutRoute,
  LabelSize,
} from "./types.js";
import { compactLoops, interference, routeBounds } from "./loop-geometry.js";
import { separateLoopPorts } from "./separate-loop-ports.js";

/** Compact side loops use final node positions, including relocated partitions. */
export function routeSelfEdges(
  graph: LayoutGraph,
  result: LayoutResult,
  fixed: ReadonlySet<string> = new Set(),
): LayoutResult {
  const reserved = graph.edges
    .filter((edge) => fixed.has(edge.id))
    .map((edge) => routeBounds(result.edges[edge.id], edge.label));
  const edges = { ...result.edges };
  for (const edge of graph.edges) {
    if (edge.from !== edge.to || fixed.has(edge.id)) continue;
    const box = result.nodes[edge.from];
    const neighbors = Object.entries(result.nodes)
      .filter(([id]) => id !== edge.from)
      .map(([, b]) => b)
      .concat(reserved);
    const candidates = compactLoops(box, edge.label);
    const selected = candidates.find(
      (route) => interference(route, edge.label, neighbors) === 0,
    );
    if (!selected) return originalRoutes(graph, result, fixed);
    edges[edge.id] = selected;
    reserved.push(routeBounds(selected, edge.label));
  }
  result.edges = edges;
  return result;
}

/** A crowded graph keeps its engine routing, rather than receiving known collisions. */
function originalRoutes(
  graph: LayoutGraph,
  result: LayoutResult,
  fixed: ReadonlySet<string>,
): LayoutResult {
  for (const edge of graph.edges)
    if (!result.edges[edge.id])
      throw new Error(
        `Self-edge “${edge.id}”: no clear compact route and no original engine route`,
      );
  return separateLoopPorts(graph, result, fixed);
}

/** Dagre 3 returns a folded path for self-edges; use its reserved label lane. */
export function reservedSelfRoute(
  box: LayoutBox,
  center: LayoutPoint,
  label: LabelSize | undefined,
  right: boolean,
): LayoutRoute {
  const [x, y, w, h] = box;
  if (right) {
    const bottom = Math.max(
      y + h + 24,
      center[1] - (label?.height ?? 0) / 2 - 12,
    );
    return {
      points: [
        [x + w / 3, y + h],
        [x + w / 3, bottom],
        [x + (w * 2) / 3, bottom],
        [x + (w * 2) / 3, y + h],
      ],
      ...(label
        ? { label: [center[0], bottom + 12 + label.height / 2] as LayoutPoint }
        : {}),
    };
  }
  const side = Math.max(x + w + 24, center[0] - (label?.width ?? 0) / 2 - 12);
  return {
    points: [
      [x + w, y + h / 3],
      [side, y + h / 3],
      [side, y + (h * 2) / 3],
      [x + w, y + (h * 2) / 3],
    ],
    ...(label
      ? { label: [side + 12 + label.width / 2, center[1]] as LayoutPoint }
      : {}),
  };
}
