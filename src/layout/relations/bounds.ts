import { longestPaths } from "./paths.js";
import type { RelationGraph } from "./types.js";

/** Feasible bounds in exact 1/64 ticks; null means no bound on that side. */
export function relationBounds(graph: RelationGraph) {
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
  return graph.variables.map((variable, i) => ({
    variable,
    lower: lower[i + 1] === -Infinity ? null : lower[i + 1],
    upper:
      negativeUpper[i + 1] === -Infinity
        ? null
        : negativeUpper[i + 1] === 0
          ? 0
          : -negativeUpper[i + 1],
  }));
}
