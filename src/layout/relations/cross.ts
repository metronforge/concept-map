import type { LayoutProblem } from "../problem.js";
import type { LayoutResult } from "../types.js";
import type { DifferenceRelation, RelationSystem } from "../math/types.js";
import { separationRelations } from "./occupied-separations.js";
import { pinAnchors } from "./pin-anchors.js";

// Source node ids cannot contain "$", so the fixed origin cannot collide.
const origin = "$cross-origin";

/** Build cross bounds after rank alignment; boxes retain engine cross positions.
 * `order` positions decide which box comes first in each separation. */
export function crossRelations(
  problem: LayoutProblem,
  boxes: LayoutResult["nodes"],
  nodeGap: number,
  minimum?: number,
  occupied = boxes,
  order = boxes,
): RelationSystem {
  const direction = problem.constraints.find((c) => c.kind === "direction");
  const axis = direction?.direction === "right" ? 1 : 0;
  const pins = pinAnchors(problem, boxes, axis);
  const pinned = new Set(pins.map((pin) => pin.variable));
  return {
    variables: [
      { id: origin, size: 0 },
      ...problem.nodes.map(({ id }) => ({ id, size: boxes[id][axis + 2] })),
    ],
    anchors: [{ id: "cross-origin", variable: origin, position: 0 }, ...pins],
    relations: [
      ...problem.nodes
        .filter(({ id }) => !pinned.has(id))
        .map(({ id }): DifferenceRelation => ({
          id: `engine.${id}`,
          from: origin,
          to: id,
          kind: "minimum",
          gap: minimum ?? boxes[id][axis],
        })),
      ...separationRelations(
        problem.nodes.map(({ id }) => id),
        boxes,
        axis,
        nodeGap,
        pinned,
        occupied,
        order,
      ),
    ],
  };
}
