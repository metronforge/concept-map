import { relationBounds } from "./bounds.js";
import { normalizeRelations } from "./normalize.js";
import { extendLongestPaths, longestPaths } from "./paths.js";
import { solveRelations } from "./solve.js";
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

/** A bound is implied iff an existing path is at least as strong.
 * Test every directed bound of an equality against the same prior graph.
 * Comparing compact coordinates alone would miss information in slack bounds.
 */
function implies(graph: RelationGraph, bounds: RelationEdge[]): boolean {
  return bounds.every((edge) => {
    const initial = Array<number>(graph.variables.length + 1).fill(-Infinity);
    initial[edge.from] = 0;
    return longestPaths(graph, initial).distances[edge.to] >= edge.weight;
  });
}

function addRelation(
  prior: RelationGraph,
  paths: ReturnType<typeof longestPaths>,
  bounds: RelationEdge[],
) {
  const redundant = implies(prior, bounds);
  prior.edges.push(...bounds);
  const next = extendLongestPaths(prior, paths, bounds);
  const status: RelationVerdict["status"] =
    next.changed !== undefined
      ? "contradicts"
      : redundant
        ? "redundant"
        : "adds-information";
  return { paths: next, status };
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
  let solution = solveRelations({ ...system, relations: [] });
  let paths = longestPaths(prior, Array(graph.variables.length + 1).fill(0));
  const verdicts: RelationVerdict[] = [];
  for (const [i, relation] of system.relations.entries()) {
    if (solution.status === "contradictory") break;
    const bounds = graph.edges.filter(
      (edge) =>
        edge.source.kind === "relation" && edge.source.id === relation.id,
    );
    const next = addRelation(prior, paths, bounds);
    paths = next.paths;
    if (next.status === "contradicts")
      solution = solveRelations({
        ...system,
        relations: system.relations.slice(0, i + 1),
      });
    verdicts.push({ id: relation.id, status: next.status });
  }
  if (solution.status !== "contradictory" && system.relations.length)
    solution = solveRelations(system);
  const bounds =
    solution.status === "contradictory" ? null : relationBounds(graph);
  return {
    status: bounds
      ? bounds.every((bound) => bound.determined)
        ? "determined"
        : "underdetermined"
      : "contradictory",
    solution,
    verdicts,
    bounds,
  };
}
