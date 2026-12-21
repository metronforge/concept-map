import type { Constraint } from "../problem.js";
import { boxSides, channelSides } from "./channel-sides.js";
import type {
  LayoutBox,
  LayoutGraph,
  LayoutPoint,
  LayoutResult,
} from "../types.js";
import { routeLayout } from "./channel-layout.js";

// Overlapping projections give no order on this axis.
function order(a: LayoutBox, b: LayoutBox, i: number) {
  return a[i] + a[i + 2] <= b[i] ? -1 : b[i] + b[i + 2] <= a[i] ? 1 : 0;
}

/** Propose channel routes only for arrows whose endpoints moved. */
export function routeMoved(
  graph: LayoutGraph,
  original: LayoutResult,
  nodes: LayoutResult["nodes"],
  viewBox: LayoutPoint,
  pins: ReadonlySet<string> = new Set(),
  perpendicular = false,
  constraints?: readonly Constraint[],
): LayoutResult | null {
  const moved = (id: string) =>
    nodes[id].some(
      (coordinate, axis) => coordinate !== original.nodes[id][axis],
    );
  const edges = graph.edges.filter(
    (edge) => moved(edge.from) || moved(edge.to),
  );
  const sides = Object.fromEntries(
    edges.flatMap((edge) => {
      const from = nodes[edge.from],
        to = nodes[edge.to];
      if (pins.has(edge.from) && pins.has(edge.to))
        return [[edge.id, boxSides(from, to, perpendicular, true)]];
      // When placement reverses two boxes, the old ports can cross the arrows.
      const before = original.nodes;
      if (
        constraints &&
        [0, 1].some(
          (i) =>
            order(before[edge.from], before[edge.to], i) * order(from, to, i) <
            0,
        )
      )
        return [[edge.id, channelSides(from, to, edge.id, constraints, true)]];
      return [];
    }),
  ) as NonNullable<Parameters<typeof routeLayout>[4]>;
  return edges.length
    ? routeLayout({ ...graph, edges }, original, nodes, viewBox, sides)
    : { ...original, nodes };
}
