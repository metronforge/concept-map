import type { ResolvedMap, SourceMap } from "../schema.js";
import type { LayoutProblem } from "./problem.js";
import type { LayoutResult } from "./types.js";
import type { Measurer } from "./ports.js";
import { selectSketch } from "./select-sketch.js";
import { sketchConflicts } from "./sketch-conflicts.js";
import { resolvedBends } from "./sketch-bends.js";

/** Internal evidence keyed by the returned drawing; never serialized into maps
 * or exposed through the package API. Weak keys do not retain past layouts. */
export const sketchChoices = new WeakMap<
  ResolvedMap,
  ReturnType<typeof selectSketch>["choice"]
>();

/** Loaded only for the preferred-sketch path, after all existing width passes. */
export function finishSketch(
  source: SourceMap,
  start: { problem: LayoutProblem; original: LayoutResult },
  existing: ResolvedMap,
  measurer: Measurer,
  widthEm?: number,
) {
  const diagnostics = sketchConflicts(start.problem);
  const selected = selectSketch(
    source,
    start.problem,
    start.original,
    existing,
    measurer,
    {
      widthEm,
      maxBends: widthEm === undefined ? resolvedBends(existing) : undefined,
      record: diagnostics.record,
    },
  );
  sketchChoices.set(selected.resolved, selected.choice);
  return { resolved: selected.resolved, hints: diagnostics.hints };
}
