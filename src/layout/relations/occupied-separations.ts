import type { LayoutBox, LayoutResult } from "../types.js";
import type { DifferenceRelation } from "../math/types.js";

/** The two facing overhangs move with their boxes, even if a later
 * placement reverses the order or translates the whole drawing. */
export function facingOverhang(
  boxes: LayoutResult["nodes"],
  occupied: (id: string) => LayoutBox,
) {
  return (from: string, to: string, i: number) => {
    const a = occupied(from);
    const box = boxes[from];
    return (
      a[i] + a[i + 2] - (box[i] + box[i + 2]) + (boxes[to][i] - occupied(to)[i])
    );
  };
}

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
  const extra = facingOverhang(boxes, (id) => occupied[id]);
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
        gap: nodeGap + extra(from, to, axis),
        size: from,
      });
    }
  }
  return relations;
}
