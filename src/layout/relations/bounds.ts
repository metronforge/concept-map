import { longestPaths } from "./paths.js";
import type { RelationGraph, RelationSource } from "./types.js";

export interface RelationBound {
  variable: string;
  determined: boolean;
  lower: number | null;
  upper: number | null;
  lowerPath: RelationSource[] | null;
  upperPath: RelationSource[] | null;
  /** Feasible coordinates in ticks with this finite end reached. */
  lowerAttainment: number[] | null;
  upperAttainment: number[] | null;
}

function attain(graph: RelationGraph, target: number, value: number | null) {
  if (value === null) return null;
  const source = { kind: "anchor" as const, id: "attainment", reverse: false };
  const anchored = {
    ...graph,
    edges: [
      ...graph.edges,
      { from: 0, to: target, weight: value, source },
      { from: target, to: 0, weight: -value, source },
    ],
  };
  const result = longestPaths(
    anchored,
    Array(graph.variables.length + 1).fill(0),
  );
  if (result.changed !== undefined)
    throw new Error("Interval endpoint is infeasible");
  return result.distances.map((distance) => distance - result.distances[0]);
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
  return graph.variables.map((variable, i) => {
    const low = lower[i + 1] === -Infinity ? null : lower[i + 1];
    const high =
      negativeUpper[i + 1] === -Infinity
        ? null
        : negativeUpper[i + 1] === 0
          ? 0
          : -negativeUpper[i + 1];
    return {
      variable,
      determined: low !== null && high !== null && low === high,
      lower: low,
      lowerPath: lowerPaths.get(i + 1) ?? null,
      lowerAttainment: attain(graph, i + 1, low),
      upper: high,
      upperPath: upperPaths.get(i + 1) ?? null,
      upperAttainment: attain(graph, i + 1, high),
    };
  });
}
