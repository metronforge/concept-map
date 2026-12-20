import type { ResolvedMap, SourceMap } from "../schema.js";
import { requiredPins } from "./inspect-routes.js";
import type { Policy } from "./screen-drawing.js";
import type { LayoutResult } from "./types.js";
import type { Winner } from "./route-drawings.js";

// Keep the rollback record internal, even when a non-sketch route is undone.
export const undoneDecisions = new WeakMap<ResolvedMap, string[]>();

/** Retain the deciding stage's enforced kinds. Free edges have no
 * geometric verdict. Their placement stage owns that check. */
export function publicationPolicy(source: SourceMap, policy: Policy): Policy {
  return {
    ...policy,
    pinned: requiredPins(source),
    constraint: (c) => c.holds === false,
  };
}

/** Only accepted winners participate. Materialize earlier drawings on
 * demand, latest first, using the engine pass that supplied the final boxes. */
export function finalDrawing(
  existing: ResolvedMap,
  selected: ResolvedMap,
  winners: readonly Winner[],
  engine: ResolvedMap,
  draw: (result: LayoutResult) => ResolvedMap,
  passes: (drawing: ResolvedMap) => boolean,
) {
  const undone: string[] = [];
  let resolved = selected;
  let index = winners.length - 1;
  if (selected !== existing && !passes(selected)) {
    undone.push("joint");
    resolved = existing;
  }
  if (resolved === existing) {
    while (index >= 0 && !passes(resolved)) {
      undone.push(winners[index--][0]);
      resolved = index < 0 ? engine : draw(winners[index][1]);
    }
  }
  if (undone.length) undoneDecisions.set(resolved, undone);
  return resolved;
}
