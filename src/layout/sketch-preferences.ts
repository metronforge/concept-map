import type { ResolvedMap, SourceMap } from "../schema.js";
import { checkHints } from "./stages/hints.js";

const kinds = new Set([
  "sameRank",
  "relation",
  "align",
  "between",
  "equalSpacing",
]);

const honoured = (source: SourceMap, resolved: ResolvedMap) =>
  new Set(
    checkHints(source, resolved).flatMap((c) =>
      c.strength === "preferred" &&
      kinds.has(c.kind) &&
      c.holds === true &&
      "path" in c &&
      c.path !== undefined
        ? [c.path]
        : [],
    ),
  );

/** Preferred relations and same-rank groups outrank preferred pins: a sketch
 * proposal that breaks one the current drawing honours is not taken. */
export function losesPreferences(
  source: SourceMap,
  current: ResolvedMap,
  proposal: ResolvedMap,
): boolean {
  const kept = honoured(source, proposal);
  return [...honoured(source, current)].some((path) => !kept.has(path));
}
