import type { LayoutResult } from "../types.js";
import type { DifferenceRelation } from "../math/types.js";

export function separationRelations(
  ids: string[],
  boxes: LayoutResult["nodes"],
  axis: 0 | 1,
  nodeGap: number,
  pinned: Set<string>,
  occupied: LayoutResult["nodes"],
  order = boxes,
): DifferenceRelation[] {
  // A total order keeps all separation bounds acyclic, including ties.
  const ordered = [...ids].sort(
    (a, b) => order[a][axis] - order[b][axis] || (a < b ? -1 : a > b ? 1 : 0),
  );
  const rank = 1 - axis;
  const relations: DifferenceRelation[] = [];
  for (const [i, from] of ordered.entries()) {
    const a = occupied[from];
    for (const to of ordered.slice(i + 1)) {
      // Two exact hand positions may overlap; the checker reports that defect.
      if (pinned.has(from) && pinned.has(to)) continue;
      const b = occupied[to];
      if (a[rank] >= b[rank] + b[rank + 2]) continue;
      if (b[rank] >= a[rank] + a[rank + 2]) continue;
      relations.push({
        id: `separate.${from}:${to}`,
        from,
        to,
        kind: "minimum",
        gap:
          nodeGap +
          overhang(boxes[from], a, axis) +
          (boxes[to][axis] - b[axis]),
        size: from,
      });
    }
  }
  return relations;
}

/** Difference between occupied and attachment trailing edges. */
function overhang(box: number[], occupied: number[], axis: number) {
  return occupied[axis] + occupied[axis + 2] - (box[axis] + box[axis + 2]);
}
