import type { RelationEdge, RelationGraph, RelationSource } from "./types.js";
import type { RelationBound } from "./bounds.js";

/** Claims can contain extreme values: use integers even for their differences. */
export function exactTicks(value: number): bigint | undefined {
  if (typeof value !== "number") return undefined;
  const ticks = value * 64;
  return Number.isSafeInteger(ticks) ? BigInt(ticks) : undefined;
}

function sourceEdge(graph: RelationGraph, source: RelationSource) {
  return graph.edges.find(
    (edge) =>
      edge.source.kind === source.kind &&
      edge.source.id === source.id &&
      edge.source.reverse === source.reverse,
  );
}

/** Resolve only source identifiers; no weight or endpoint comes from a claim. */
function walk(graph: RelationGraph, sources: RelationSource[]) {
  if (!sources.length) return undefined;
  const edges: RelationEdge[] = [];
  for (const source of sources) {
    const edge = sourceEdge(graph, source);
    if (!edge || (edges.length && edges.at(-1)!.to !== edge.from))
      return undefined;
    edges.push(edge);
  }
  return edges;
}

export function checkChain(
  graph: RelationGraph,
  sources: RelationSource[],
  target: number,
  coordinates: bigint[],
): boolean {
  const edges = walk(graph, sources);
  if (!edges || edges[0].from !== 0 || edges.at(-1)!.to !== target)
    return false;
  return edges.every(
    (edge) =>
      coordinates[edge.to] - coordinates[edge.from] === BigInt(edge.weight),
  );
}

export function checkCycle(
  graph: RelationGraph,
  sources: RelationSource[],
  sum: number,
): boolean {
  const edges = walk(graph, sources);
  if (!edges || edges[0].from !== edges.at(-1)!.to) return false;
  const total = edges.reduce((value, edge) => value + BigInt(edge.weight), 0n);
  return total > 0n && total === exactTicks(sum);
}

export function satisfies(graph: RelationGraph, coordinates: bigint[]) {
  return graph.edges.every(
    (edge) =>
      coordinates[edge.to] - coordinates[edge.from] >= BigInt(edge.weight),
  );
}

export function checkShift(
  graph: RelationGraph,
  coordinates: bigint[],
  shift: { variables: string[]; delta: number },
): boolean {
  const delta = exactTicks(shift.delta);
  const indices = Array.from(
    shift.variables,
    (id) => graph.variables.indexOf(id) + 1,
  );
  const moving = new Set(indices);
  if (delta === undefined || delta === 0n || !moving.size || moving.has(0))
    return false;
  if (moving.size !== indices.length) return false;
  // A second feasible placement proves freedom even when a bound limits
  // how far the group can move.
  return satisfies(
    graph,
    coordinates.map((value, i) => value + (moving.has(i) ? delta : 0n)),
  );
}

/** Check a path to the origin, or independently prove that none exists. */
function checkBoundPath(
  graph: RelationGraph,
  target: number,
  value: number | null,
  path: RelationSource[] | null,
  reverse: boolean,
): boolean {
  const seen = new Set([0]);
  const queue = [0];
  for (let i = 0; i < queue.length; i++)
    for (const edge of graph.edges) {
      const from = reverse ? edge.to : edge.from;
      const to = reverse ? edge.from : edge.to;
      if (from !== queue[i] || seen.has(to)) continue;
      seen.add(to);
      queue.push(to);
    }
  if (value === null) return path === null && !seen.has(target);
  if (!Number.isSafeInteger(value) || !path?.length || !seen.has(target))
    return false;
  let vertex = 0;
  let weight = 0n;
  for (const source of path) {
    const edge = sourceEdge(graph, source);
    if (!edge || (reverse ? edge.to : edge.from) !== vertex) return false;
    vertex = reverse ? edge.from : edge.to;
    weight += BigInt(edge.weight);
  }
  return vertex === target && weight === BigInt(reverse ? -value : value);
}

function checkAttainment(
  graph: RelationGraph,
  target: number,
  value: number | null,
  placement: number[] | null,
): boolean {
  if (value === null) return placement === null;
  if (
    !Array.isArray(placement) ||
    placement.length !== graph.variables.length + 1
  )
    return false;
  if (placement[0] !== 0 || placement[target] !== value) return false;
  if (!placement.every(Number.isSafeInteger)) return false;
  return satisfies(graph, placement.map(BigInt));
}

function checkRay(
  graph: RelationGraph,
  target: number,
  value: number | null,
  ray: { placement: number[]; variables: string[] } | null,
  upward: boolean,
): boolean {
  if (value !== null) return ray === null;
  if (!ray || !Array.isArray(ray.placement) || !Array.isArray(ray.variables))
    return false;
  if (
    ray.placement.length !== graph.variables.length + 1 ||
    ray.placement[0] !== 0
  )
    return false;
  if (!ray.placement.every(Number.isSafeInteger)) return false;
  const moving = new Set(
    ray.variables.map((id) => graph.variables.indexOf(id) + 1),
  );
  if (
    moving.has(0) ||
    !moving.has(target) ||
    moving.size !== ray.variables.length
  )
    return false;
  if (!satisfies(graph, ray.placement.map(BigInt))) return false;
  return graph.edges.every((edge) =>
    upward
      ? !moving.has(edge.from) || moving.has(edge.to)
      : !moving.has(edge.to) || moving.has(edge.from),
  );
}

/** Check endpoint paths, reachability and feasible attainment independently. */
export function checkRelationBoundPaths(
  graph: RelationGraph,
  bounds: RelationBound[],
): boolean {
  if (bounds.length !== graph.variables.length) return false;
  return bounds.every(
    (bound, i) =>
      bound.variable === graph.variables[i] &&
      bound.determined ===
        (bound.lower !== null &&
          bound.upper !== null &&
          bound.lower === bound.upper) &&
      checkBoundPath(graph, i + 1, bound.lower, bound.lowerPath, false) &&
      checkBoundPath(graph, i + 1, bound.upper, bound.upperPath, true) &&
      checkAttainment(graph, i + 1, bound.lower, bound.lowerAttainment) &&
      checkAttainment(graph, i + 1, bound.upper, bound.upperAttainment) &&
      checkRay(graph, i + 1, bound.lower, bound.lowerRay, false) &&
      checkRay(graph, i + 1, bound.upper, bound.upperRay, true),
  );
}
export function checkRelationBoundStatus(
  graph: RelationGraph,
  bounds: RelationBound[],
  status: "determined" | "underdetermined" | "contradictory",
): boolean {
  if (status === "contradictory" || !checkRelationBoundPaths(graph, bounds))
    return false;
  const fixed = bounds.every((bound) => bound.determined);
  return status === (fixed ? "determined" : "underdetermined");
}
