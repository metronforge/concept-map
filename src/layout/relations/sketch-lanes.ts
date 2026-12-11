import type { LayoutProblem } from "../problem.js";
import type { LayoutResult } from "../types.js";
import type { DifferenceRelation, RelationSystem } from "../math/types.js";

function memberBounds(
  id: string,
  origin: string,
  start: number,
  end: number,
): DifferenceRelation[] {
  return [
    {
      id: `lane.start.${id}`,
      from: origin,
      to: id,
      kind: "minimum",
      gap: start,
    },
    {
      id: `lane.end.${id}`,
      from: id,
      to: origin,
      kind: "minimum",
      gap: -end,
      size: id,
    },
  ];
}

/** Keep engine lane extents, including the rank heading space, during sketch placement. */
export function containMembers(
  problem: LayoutProblem,
  original: LayoutResult,
  system: RelationSystem,
  axis: 0 | 1,
  preserveHeading = false,
): void {
  const origin = system.anchors[0].variable;
  for (const lane of problem.groups) {
    const members = problem.nodes.filter((node) => node.lane === lane.id);
    const boxes = members.map((node) => original.nodes[node.id]);
    const laneBox = original.lanes[lane.id];
    const start = preserveHeading
      ? Math.min(...boxes.map((box) => box[axis]))
      : laneBox[axis];
    const end = laneBox[axis] + laneBox[axis + 2];
    for (const { id } of members)
      system.relations.push(...memberBounds(id, origin, start, end));
  }
}
