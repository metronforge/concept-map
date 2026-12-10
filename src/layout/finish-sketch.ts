import type { ResolvedMap, SourceMap } from "../schema.js";
import type { PlacementOutcome } from "./outcomes.js";
import { checkHints } from "./stages/hints.js";
import { statedHints } from "./hints.js";
import { isStatedRelation } from "./problem.js";
import type { UnsupportedHint } from "./types.js";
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

type Sketch = NonNullable<
  Extract<PlacementOutcome, { kind: "placed" }>["sketch"]
>;

function matchesPublishedAttachments(start: Sketch, existing: ResolvedMap) {
  const nodes = Object.entries(start.original.nodes);
  return (
    nodes.length === Object.keys(existing.nodes).length &&
    nodes.every(([id, [, , width, height]]) => {
      const box = existing.nodes[id]?.box;
      return box?.[2] === width && box[3] === height;
    })
  );
}

/** Loaded only for the preferred-sketch path, after all existing width passes. */
export function finishSketch(
  source: SourceMap,
  start: Sketch,
  existing: ResolvedMap,
  measurer: Measurer,
  widthEm?: number,
  rejected: readonly UnsupportedHint[] = [],
  naturalHints?: readonly UnsupportedHint[],
) {
  // The joint solver retains the dimensions of its engine start. A stale or
  // unrepaired start cannot replace the current measured relation drawing.
  if (
    start.preserveAttachments &&
    (naturalHints ||
      start.repairedAttachments ||
      !matchesPublishedAttachments(start, existing))
  )
    return { resolved: existing, hints: [] };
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
  return {
    resolved: selected.resolved,
    hints: [
      ...diagnostics.hints,
      ...undonePreferences(source, existing, selected.resolved, rejected),
    ],
  };
}

/** Judge the returned geometry without replacing earlier solver rejections. */
function undonePreferences(
  source: SourceMap,
  before: ResolvedMap,
  after: ResolvedMap,
  rejected: readonly UnsupportedHint[],
): UnsupportedHint[] {
  const accepted = new Set(
    checkHints(source, before).flatMap((hint) =>
      hint.holds === true && "path" in hint ? [hint.path] : [],
    ),
  );
  for (const hint of rejected) accepted.delete(hint.path);
  const lost = new Set(
    checkHints(source, after).flatMap((hint) =>
      hint.holds === false && "path" in hint ? [hint.path] : [],
    ),
  );
  return statedHints(source).flatMap((hint): UnsupportedHint[] =>
    hint.strength === "preferred" &&
    (hint.kind === "sameRank" || isStatedRelation(hint)) &&
    accepted.has(hint.path) &&
    lost.has(hint.path)
      ? [
          {
            ...hint,
            reason: "unsupported",
            message: `${hint.path}: undone by sketch selection`,
          },
        ]
      : [],
  );
}
