/**
 * Joint search over both axes on conflict (ADR 0035). Each axis is solved on
 * its own first. When that ends in a conflict with the engine's order, the
 * search branches only on the pairs of boxes named in the conflict: each is
 * kept apart on one axis, in one order. Sides closer to the engine drawing
 * are tried first, and the number of placements is bounded.
 */
import type { Axis } from "./stated-rows.js";
import type { Box, Side, StatedInput, StatedOutcome } from "./stated-types.js";

/** Placements the search may try for one call. */
const BUDGET = 32;

/** Gap between two boxes along an axis; negative when they overlap on it. */
function apart(a: Box, b: Box, i: 0 | 1): number {
  return Math.max(b[i] - a[i] - a[i + 2], a[i] - b[i] - b[i + 2]);
}

/** The four sides of a pair, the axis on which the engine drew the boxes
 * further apart first, the engine's order before the reversed one. */
export function sides(boxes: StatedInput["boxes"], key: string): Side[] {
  const [u, v] = key.split("|") as [string, string];
  const [a, b] = [boxes[u]!, boxes[v]!];
  const axes: Axis[] =
    apart(a, b, 0) >= apart(a, b, 1) ? ["x", "y"] : ["y", "x"];
  return axes.flatMap((axis) => {
    const i = axis === "x" ? 0 : 1;
    const first = a[i] <= b[i] ? u : v;
    return [
      { axis, first },
      { axis, first: first === u ? v : u },
    ];
  });
}

export function searchSides(
  input: StatedInput,
  start: StatedOutcome,
  place: (input: StatedInput) => StatedOutcome,
): StatedOutcome | undefined {
  let budget = BUDGET;
  const visit = (
    chosen: ReadonlyMap<string, Side>,
    outcome: StatedOutcome,
  ): StatedOutcome | undefined => {
    if (outcome.status !== "branch" || outcome.preferenceConflict) return;
    const key = outcome.pairs?.find((pair) => !chosen.has(pair));
    if (!key) return;
    for (const side of sides(input.boxes, key)) {
      if (budget-- <= 0) return;
      const next = new Map(chosen).set(key, side);
      const placed = place({ ...input, sides: next });
      if (placed.status === "placed") return placed;
      const found = visit(next, placed);
      if (found) return found;
    }
  };
  return visit(input.sides ?? new Map(), start);
}
