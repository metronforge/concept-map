import { extendLongestPaths, longestPaths } from "./paths.js";
import type { RelationEdge, RelationGraph } from "./types.js";

/** Keep source-specific longest paths current as the relation prefix grows. */
export function trackImplication(graph: RelationGraph) {
  const cached = new Map<
    number,
    { paths: ReturnType<typeof longestPaths>; edgeCount: number }
  >();
  return (edge: Pick<RelationEdge, "from" | "to" | "weight">): boolean => {
    let entry = cached.get(edge.from);
    if (!entry) {
      const initial = Array<number>(graph.variables.length + 1).fill(-Infinity);
      initial[edge.from] = 0;
      entry = {
        paths: longestPaths(graph, initial),
        edgeCount: graph.edges.length,
      };
      cached.set(edge.from, entry);
    } else if (entry.edgeCount < graph.edges.length) {
      entry.paths = extendLongestPaths(
        graph,
        entry.paths,
        graph.edges.slice(entry.edgeCount),
      );
      entry.edgeCount = graph.edges.length;
    }
    return entry.paths.distances[edge.to] >= edge.weight;
  };
}
