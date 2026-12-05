import type { ResolvedMap } from "../schema.js";

/** Separate 16-unit badges by a 4-unit gap, without hiding row overflow. */
export function badgeRowPoint(
  [x, y, w]: ResolvedMap["nodes"][string]["box"],
  index: number,
  side: "left" | "right",
): [number, number] {
  return side === "right"
    ? [x + w - 2 - index * 20, y + 2]
    : [x + 4 + index * 20, y + 4];
}
