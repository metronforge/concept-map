import { longestPaths } from "./paths.js";
import type { RelationEdge, RelationGraph, RelationSource } from "./types.js";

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
  /** A feasible placement and a group that can move without limit. */
  lowerRay: { placement: number[]; variables: string[] } | null;
  upperRay: { placement: number[]; variables: string[] } | null;
}

function ray(
  graph: RelationGraph,
  target: number,
  neighbors: number[][],
  placement: number[],
) {
  const seen = new Set([target]);
  const queue = [target];
  for (let i = 0; i < queue.length; i++)
    for (const to of neighbors[queue[i]]) {
      if (seen.has(to)) continue;
      seen.add(to);
      queue.push(to);
    }
  if (seen.has(0)) throw new Error("Unbounded ray reaches the origin");
  return {
    placement,
    variables: queue.sort((a, b) => a - b).map((i) => graph.variables[i - 1]),
  };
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

function tightPaths(edges: RelationEdge[][], distances: number[]) {
  const paths = new Map<number, RelationSource[]>([[0, []]]);
  const queue = [0];
  for (let i = 0; i < queue.length; i++) {
    const from = queue[i];
    for (const edge of edges[from]) {
      if (paths.has(edge.to)) continue;
      if (distances[edge.to] !== distances[from] + edge.weight) continue;
      paths.set(edge.to, [...paths.get(from)!, edge.source]);
      queue.push(edge.to);
    }
  }
  return paths;
}

function edgeIndex(graph: RelationGraph) {
  const size = graph.variables.length + 1;
  const outgoing: RelationEdge[][] = Array.from({ length: size }, () => []);
  const incoming: RelationEdge[][] = Array.from({ length: size }, () => []);
  const successors: number[][] = Array.from({ length: size }, () => []);
  const predecessors: number[][] = Array.from({ length: size }, () => []);
  for (const edge of graph.edges) {
    outgoing[edge.from].push(edge);
    incoming[edge.to].push({ ...edge, from: edge.to, to: edge.from });
    successors[edge.from].push(edge.to);
    predecessors[edge.to].push(edge.from);
  }
  return { outgoing, incoming, successors, predecessors };
}

function feasiblePlacement(graph: RelationGraph): number[] {
  const initial = Array(graph.variables.length + 1).fill(0);
  const feasible = longestPaths(graph, initial).distances;
  return feasible.map((value) => value - feasible[0]);
}

function startingPlacement(graph: RelationGraph, feasible?: number[]) {
  return feasible
    ? feasible.map((value) => value - feasible[0])
    : feasiblePlacement(graph);
}

function endpointPlacement(
  graph: RelationGraph,
  target: number,
  value: number | null,
  placement: number[],
): number[] | null {
  return value !== null && placement[target] === value
    ? placement
    : attain(graph, target, value);
}

function upperValue(negativeUpper: number): number | null {
  if (negativeUpper === -Infinity) return null;
  return negativeUpper === 0 ? 0 : -negativeUpper;
}

function reverseGraph(graph: RelationGraph): RelationGraph {
  return {
    ...graph,
    edges: graph.edges.map((edge) => ({
      ...edge,
      from: edge.to,
      to: edge.from,
    })),
  };
}

/** Feasible bounds in exact 1/64 ticks; null means no bound on that side. */
export function relationBounds(
  graph: RelationGraph,
  feasible?: number[],
): RelationBound[] {
  const initial = [0, ...graph.variables.map(() => -Infinity)];
  const lower = longestPaths(graph, initial).distances;
  // For y = -x, x[to] - x[from] >= weight becomes
  // y[from] - y[to] >= weight. The same path search gives -upper.
  const reversed = reverseGraph(graph);
  const negativeUpper = longestPaths(reversed, initial).distances;
  const index = edgeIndex(graph);
  const lowerPaths = tightPaths(index.outgoing, lower);
  const upperPaths = tightPaths(index.incoming, negativeUpper);
  const placement = startingPlacement(graph, feasible);
  return graph.variables.map((variable, i) => {
    const low = lower[i + 1] === -Infinity ? null : lower[i + 1];
    const high = upperValue(negativeUpper[i + 1]);
    const lowerAttainment = endpointPlacement(graph, i + 1, low, placement);
    return {
      variable,
      determined: low !== null && high !== null && low === high,
      lower: low,
      lowerPath: lowerPaths.get(i + 1) ?? null,
      lowerAttainment,
      upper: high,
      upperPath: upperPaths.get(i + 1) ?? null,
      upperAttainment: endpointPlacement(graph, i + 1, high, placement),
      lowerRay:
        low === null ? ray(graph, i + 1, index.predecessors, placement) : null,
      upperRay:
        high === null ? ray(graph, i + 1, index.successors, placement) : null,
    };
  });
}
