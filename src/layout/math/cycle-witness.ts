import { checkMixedContradiction } from "./check-mixed-contradiction.js";
import type { MixedFarkasWitness } from "./mixed-rows.js";
import { longestPaths, positiveCycle } from "./paths.js";
import { one, zero } from "./rational.js";
import type { RelationGraph } from "./types.js";

/** One unit on each edge of a simple positive cycle gives 0 >= a positive
 * sum. Anchors and equalities already have both directions in the graph. */
export function cycleWitness(
  graph: RelationGraph,
): MixedFarkasWitness | undefined {
  // Start everywhere, including components disconnected from the origin.
  const initial = Array<number>(graph.variables.length + 1).fill(0);
  const { predecessors, changed } = longestPaths(graph, initial);
  if (changed === undefined) return;
  const cycle = new Set(positiveCycle(predecessors, changed));
  const proof = {
    bounds: graph.edges.map((edge) => (cycle.has(edge) ? one : zero)),
    equalities: [],
  };
  return checkMixedContradiction(graph, [], proof) ? proof : undefined;
}
