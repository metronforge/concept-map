import type {
  LayoutBox,
  LayoutGraph,
  LayoutPoint,
  LayoutResult,
} from "../types.js";

/** Repair inward floating-point roundoff before the strict port-side test.
 * This applies only to joint routing; external engine offsets stay intact. */
export function jointPorts(
  graph: LayoutGraph,
  original: LayoutResult,
): LayoutResult {
  const edges = { ...original.edges };
  for (const { id, from, to } of graph.edges) {
    const edge = edges[id];
    if (
      !edge ||
      edge.points.length < 2 ||
      !original.nodes[from] ||
      !original.nodes[to]
    )
      continue;
    const points = [...edge.points];
    points[0] = boundaryPoint(points[0], original.nodes[from]);
    points[points.length - 1] = boundaryPoint(
      points.at(-1)!,
      original.nodes[to],
    );
    edges[id] = { ...edge, points };
  }
  return { ...original, edges };
}

function boundaryPoint(point: LayoutPoint, box: LayoutBox): LayoutPoint {
  // A genuinely external terminal may carry an intentional offset.
  if (
    [0, 1].some(
      (axis) =>
        point[axis] < box[axis] || point[axis] > box[axis] + box[axis + 2],
    )
  )
    return point;
  return point.map((value, axis) => {
    for (const boundary of [box[axis], box[axis] + box[axis + 2]]) {
      const roundoff =
        Number.EPSILON * Math.max(1, Math.abs(value), Math.abs(boundary));
      if (Math.abs(value - boundary) <= roundoff) return boundary;
    }
    return value;
  }) as LayoutPoint;
}
