import type { ResolvedMap, SourceMap } from "../schema.js";
import type { UnsupportedHint } from "./types.js";
import { hintPaths, statedHints } from "./hints.js";
import type { LayoutEngine } from "./types.js";
import type { DrawingOptions } from "./work.js";
import type { Measurer } from "./ports.js";
import type { RouteHistory } from "./route-drawings.js";

type Resolution = {
  resolved: ResolvedMap;
  hints: readonly UnsupportedHint[];
  routes?: RouteHistory;
};

const droppedFree = (hint: UnsupportedHint) =>
  hint.kind === "free" && hint.strength === "preferred";

export function restoreNarrowFree(
  source: SourceMap,
  initial: Resolution,
  natural: readonly UnsupportedHint[],
  resolve: (
    map: SourceMap,
    engine: LayoutEngine,
    measurer: Measurer,
    options: DrawingOptions,
  ) => Promise<Resolution>,
  args: [LayoutEngine, Measurer, DrawingOptions],
): Resolution | Promise<Resolution> {
  const droppedAtNaturalWidth = new Set(
    natural.filter(droppedFree).map(({ path }) => path),
  );
  return !source.layout?.hints.some(({ kind }) => kind === "pin") &&
    initial.hints.some(
      (hint) => droppedFree(hint) && !droppedAtNaturalWidth.has(hint.path),
    )
    ? restoreResponsiveFree(source, initial, (map) => resolve(map, ...args))
    : initial;
}

/** If the responsive trial drops a free hint, its natural measurement anchor
 * may still reflect that preference. Resolve from the remaining source hints
 * so neither the width decision nor its text floor depends on the drop. */
export async function restoreResponsiveFree(
  source: SourceMap,
  initial: Resolution,
  resolve: (map: SourceMap) => Promise<Resolution>,
): Promise<Resolution> {
  let active = statedHints(source).map(({ path }, index) => ({
    path,
    hint: source.layout!.hints[index],
  }));
  let result = initial;
  const dropped: UnsupportedHint[] = [];
  for (;;) {
    const refused = result.hints.filter(droppedFree);
    const paths = new Set(refused.map(({ path }) => path));
    const kept = active.filter(({ path }) => !paths.has(path));
    if (kept.length === active.length)
      return {
        ...result,
        resolved: { ...result.resolved, layout: source.layout },
        hints: [...dropped, ...result.hints],
      };
    dropped.push(...refused);
    active = kept;
    const map = {
      ...source,
      layout: { ...source.layout, hints: active.map(({ hint }) => hint) },
    };
    Object.defineProperty(map, hintPaths, {
      value: active.map(({ path }) => path),
    });
    result = await resolve(map);
  }
}
