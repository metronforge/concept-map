import { longestPaths } from "./paths.js";
import type { RelationGraph, RelationSource } from "./types.js";

export interface RelationBound {
  variable: string;
  lower: number | null;
  upper: number | null;
  lowerPath: RelationSource[] | null;
  upperPath: RelationSource[] | null;
}

function tightPaths(graph: RelationGraph, distances: number[]) {
  const paths = new Map<number, RelationSource[]>([[0, []]]);
  const queue = [0];
  for (let i = 0; i < queue.length; i++) {
    const from = queue[i];
    for (const edge of graph.edges) {
      if (edge.from !== from || paths.has(edge.to)) continue;
      if (distances[edge.to] !== distances[from] + edge.weight) continue;
      paths.set(edge.to, [...paths.get(from)!, edge.source]);
      queue.push(edge.to);
    }
  }
  return paths;
}

/** Feasible bounds in exact 1/64 ticks; null means no bound on that side. */
export function relationBounds(graph: RelationGraph): RelationBound[] {
  const initial = [0, ...graph.variables.map(() => -Infinity)];
  const lower = longestPaths(graph, initial).distances;
  // For y = -x, x[to] - x[from] >= weight becomes
  // y[from] - y[to] >= weight. The same path search gives -upper.
  const reversed: RelationGraph = {
    ...graph,
    edges: graph.edges.map((edge) => ({
      ...edge,
      from: edge.to,
      to: edge.from,
    })),
  };
  const negativeUpper = longestPaths(reversed, initial).distances;
  const lowerPaths = tightPaths(graph, lower);
  const upperPaths = tightPaths(reversed, negativeUpper);
  return graph.variables.map((variable, i) => ({
    variable,
    lower: lower[i + 1] === -Infinity ? null : lower[i + 1],
    lowerPath: lowerPaths.get(i + 1) ?? null,
    upper:
      negativeUpper[i + 1] === -Infinity
        ? null
        : negativeUpper[i + 1] === 0
          ? 0
          : -negativeUpper[i + 1],
    upperPath: upperPaths.get(i + 1) ?? null,
  }));
}
