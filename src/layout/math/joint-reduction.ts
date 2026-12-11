import { relationBounds } from "./bounds.js";
import type { RelationBound } from "./bounds.js";
import { checkRelationBoundPaths } from "./check-witness.js";
import { normalizeRelations } from "./normalize.js";
import { longestPaths } from "./paths.js";
import type { RelationGraph, RelationSystem } from "./types.js";

export interface ReducedJointSketch {
  graph: RelationGraph;
  bounds: RelationBound[];
  /** Original vertices map to a free vertex or the fixed origin. */
  vertices: number[];
  /** Fixed coordinates in ticks; free vertices have zero offset. */
  offsets: number[];
  counts: {
    fixedCoordinates: number;
    freeCoordinates: number;
    fixedBoxes: number;
    freeBoxes: number;
  };
}

function substitute(graph: RelationGraph, bounds: RelationBound[]) {
  const variables: string[] = [],
    sizes: number[] = [];
  const vertices = [0],
    offsets = [0];
  for (const [i, bound] of bounds.entries()) {
    if (!bound.determined) {
      variables.push(bound.variable);
      sizes.push(graph.sizes[i]);
    }
    vertices.push(bound.determined ? 0 : variables.length);
    offsets.push(bound.determined ? bound.lower! : 0);
  }
  const edges = graph.edges.flatMap((edge) => {
    const from = vertices[edge.from],
      to = vertices[edge.to];
    if (from === to) return [];
    const weight = edge.weight + offsets[edge.from] - offsets[edge.to];
    if (!Number.isSafeInteger(weight))
      throw new RangeError("Reduced relation weight exceeds exact ticks");
    return [{ ...edge, from, to, weight }];
  });
  return { graph: { variables, sizes, edges }, vertices, offsets };
}

/** Fix only coordinates with independently checked equal two-sided bounds.
 * A box is fixed only when both coordinates are fixed. Lane and origin
 * variables count as coordinates but never as boxes. No layout caller yet.
 */
export function reduceJointSketch(
  system: RelationSystem,
  boxes: string[],
): ReducedJointSketch | null {
  const graph = normalizeRelations(system);
  const paths = longestPaths(graph, Array(graph.variables.length + 1).fill(0));
  if (paths.changed !== undefined) return null;
  const bounds = relationBounds(graph, paths.distances);
  if (!checkRelationBoundPaths(graph, bounds)) return null;
  const reduced = substitute(graph, bounds);
  const fixed = new Set(
    bounds.filter((b) => b.determined).map((b) => b.variable),
  );
  const fixedBoxes = boxes.filter(
    (id) => fixed.has(`x.${id}`) && fixed.has(`y.${id}`),
  ).length;
  return {
    ...reduced,
    bounds,
    counts: {
      fixedCoordinates: fixed.size,
      freeCoordinates: graph.variables.length - fixed.size,
      fixedBoxes,
      freeBoxes: boxes.length - fixedBoxes,
    },
  };
}

/** Restore the full vertex order for checking the final placement. */
export function restoreJointCoordinates(
  reduced: ReducedJointSketch,
  positions: number[],
): number[] {
  if (
    positions.length !== reduced.graph.variables.length + 1 ||
    positions[0] !== 0 ||
    !positions.every(Number.isSafeInteger)
  )
    throw new RangeError(
      "Reduced placement must use exact ticks and a zero origin",
    );
  return reduced.vertices.map((vertex, i) => {
    const value = positions[vertex] + reduced.offsets[i];
    if (!Number.isSafeInteger(value))
      throw new RangeError("Restored coordinate exceeds exact ticks");
    return value;
  });
}
