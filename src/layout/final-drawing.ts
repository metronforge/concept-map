import type { ResolvedMap } from "../schema.js";
import type { LayoutResult } from "./types.js";
import type { Winner, RouteDrawings } from "./route-drawings.js";

export interface Published {
  raw: ResolvedMap;
  resolved: ResolvedMap;
  preferredBefore?: Published;
}

export type RouteHistory = RouteDrawings & {
  readonly reportHintDefects?: boolean;
  publish: (result: LayoutResult) => Published;
};

/** Keep the rollback record off the map and the public report. */
export const undoneDecisions = new WeakMap<ResolvedMap, string[]>();

/** Test the selected drawing first. Materialize older winners only on failure,
 * newest first, ending with the engine that supplied this pass's boxes. */
export function finalDrawing(
  current: Published,
  selected: ResolvedMap,
  winners: readonly Winner[],
  engine: Published,
  draw: (result: LayoutResult) => Published,
  passes: (item: Published) => boolean,
) {
  const undone: string[] = [];
  if (selected !== current.resolved) {
    // A joint proposal already carries its reserved, refined annotations.
    if (passes({ raw: selected, resolved: selected })) return selected;
    undone.push("joint");
  }
  let item = current;
  for (let i = winners.length - 1; i >= 0 && !passes(item); i--) {
    undone.push(winners[i][0]);
    item = i ? draw(winners[i - 1][1]) : engine;
  }
  if (undone.length) undoneDecisions.set(item.resolved, undone);
  return item.resolved;
}
