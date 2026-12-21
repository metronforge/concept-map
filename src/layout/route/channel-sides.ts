import type { Constraint } from "../problem.js";
import type { LayoutBox } from "../types.js";

type Side = "top" | "right" | "bottom" | "left";

/** Diagonally separated boxes can use a horizontal exit and a vertical entry. */
export function boxSides(
  from: LayoutBox,
  to: LayoutBox,
  perpendicular: boolean,
  pinned = false,
): { from: Side; to: Side } {
  const dx = to[0] + to[2] / 2 - from[0] - from[2] / 2;
  const dy = to[1] + to[3] / 2 - from[1] - from[3] / 2;
  const gapX = Math.abs(dx) - (from[2] + to[2]) / 2;
  const gapY = Math.abs(dy) - (from[3] + to[3]) / 2;
  if (perpendicular && gapX > 0 && gapY > 0)
    return { from: dx > 0 ? "right" : "left", to: dy > 0 ? "top" : "bottom" };
  if (Math.abs(dx) >= Math.abs(dy)) {
    if (pinned && gapX < 0 && gapY < 0) return { from: "bottom", to: "bottom" };
    return dx >= 0
      ? { from: "right", to: "left" }
      : { from: "left", to: "right" };
  }
  return dy >= 0
    ? { from: "bottom", to: "top" }
    : { from: "top", to: "bottom" };
}

/** Choose facing sides, overridden by the arrow's stated side hints. */
export function channelSides(
  from: LayoutBox,
  to: LayoutBox,
  edge: string,
  constraints: readonly Constraint[],
  perpendicular = false,
): { from: Side; to: Side } {
  const sides = boxSides(from, to, perpendicular);
  const required = new Set<string>();
  for (const hint of constraints) {
    if (hint.kind !== "side" || hint.edge !== edge || required.has(hint.end))
      continue;
    sides[hint.end] = hint.side;
    if (hint.strength === "required") required.add(hint.end);
  }
  return sides;
}
