import type { ResolvedMap } from "../schema.js";

/** The k-th number of a row along a node's top edge: visit numbers run left
 * from the top-right corner, callout markers right from the top-left corner.
 * Numbers are 16 units wide with a 4-unit gap; a row that runs past the box
 * is drawn as it is and reported by the checker. */
export function badgeRowPoint(
  [x, y, w]: ResolvedMap["nodes"][string]["box"],
  index: number,
  side: "left" | "right",
): [number, number] {
  return side === "right"
    ? [x + w - 2 - index * 20, y + 2]
    : [x + 4 + index * 20, y + 4];
}
