import { relationBounds } from "./bounds.js";
import { freeWitness } from "./free-witness.js";
import { normalizeRelations } from "./normalize.js";
import { trackImplication } from "./implication.js";
import { extendLongestPaths, longestPaths } from "./paths.js";
import { solutionFromPaths } from "./solve.js";
import type { RelationSolution } from "./result.js";
import type { RelationBound } from "./bounds.js";
import type { RelationEdge, RelationGraph, RelationSystem } from "./types.js";

export interface RelationVerdict {
  id: string;
  status: "adds-information" | "redundant" | "contradicts";
}

export interface RelationExplanation {
  /** Uniqueness from both interval ends, independent of compact placement. */
  status: RelationSolution["status"];
  /** A status witness using only anchors and the judged relation prefix. */
  solution: RelationSolution;
  /** Source order; empty if anchors contradict, ends at the first conflict. */
  verdicts: RelationVerdict[];
  /** Exact feasible intervals; absent when the judged prefix contradicts. */
  bounds: RelationBound[] | null;
}

function addRelation(
  prior: RelationGraph,
  paths: ReturnType<typeof longestPaths>,
  bounds: RelationEdge[],
  implies: ReturnType<typeof trackImplication>,
) {
  const redundant = bounds.every(implies);
  // An implied bound cannot improve any path, so later prefixes need not
  // revisit it. The full graph still supplies source-backed interval proofs.
  if (!redundant) prior.edges.push(...bounds);
  const next = redundant ? paths : extendLongestPaths(prior, paths, bounds);
  const status: RelationVerdict["status"] =
    next.changed !== undefined
      ? "contradicts"
      : redundant
        ? "redundant"
        : "adds-information";
  return { paths: next, status };
}

function explanationResult(
  graph: RelationGraph,
  prior: RelationGraph,
  paths: ReturnType<typeof longestPaths>,
) {
  const compact = solutionFromPaths(prior, paths);
  const bounds =
    compact.status === "contradictory"
      ? null
      : relationBounds(graph, paths.distances);
  const status = bounds
    ? bounds.every((bound) => bound.determined)
      ? "determined"
      : "underdetermined"
    : "contradictory";
  const solution =
    status === "underdetermined" && bounds
      ? freeWitness(graph, bounds)
      : compact;
  return { status, solution, bounds } as const;
}

/** Internal ordered diagnostics. checkRelations independently checks solution;
 * verdicts describe implication by preceding relations, not just one placement.
 * Contradictory anchors close the report before any relation is judged.
 */
export function explainRelations(system: RelationSystem): RelationExplanation {
  const graph = normalizeRelations(system);
  const prior = {
    ...graph,
    edges: graph.edges.filter((edge) => edge.source.kind === "anchor"),
  };
  let paths = longestPaths(prior, Array(graph.variables.length + 1).fill(0));
  const implies = trackImplication(prior);
  const relationEdges = new Map<string, RelationEdge[]>();
  for (const edge of graph.edges) {
    if (edge.source.kind !== "relation") continue;
    const edges = relationEdges.get(edge.source.id) ?? [];
    edges.push(edge);
    relationEdges.set(edge.source.id, edges);
  }
  const verdicts: RelationVerdict[] = [];
  for (const relation of system.relations) {
    if (paths.changed !== undefined) break;
    const bounds = relationEdges.get(relation.id)!;
    const next = addRelation(prior, paths, bounds, implies);
    paths = next.paths;
    verdicts.push({ id: relation.id, status: next.status });
  }
  return {
    ...explanationResult(graph, prior, paths),
    verdicts,
  };
}
