import type { ResolvedMap, SourceMap } from "../schema.js";
import type { PlacementOutcome } from "./outcomes.js";
import type { SketchDrawings } from "./sketch-drawings.js";
import type { Measurer } from "./ports.js";
import { selectSketch } from "./select-sketch.js";
import { sketchConflicts } from "./sketch-conflicts.js";
import { resolvedBends } from "./sketch-bends.js";

/** Internal evidence keyed by the returned drawing; never serialized into maps
 * or exposed through the package API. Weak keys do not retain past layouts. */
export const sketchChoices = new WeakMap<
  ResolvedMap,
  | ReturnType<typeof selectSketch>["choice"]
  | { variant: "existing"; reason: "measurement-boundary" }
  | { variant: "existing"; reason: "engine-screen"; undone: string[] }
>();

export type Sketch = NonNullable<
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

function keepMeasuredDrawing(resolved: ResolvedMap) {
  sketchChoices.set(resolved, {
    variant: "existing",
    reason: "measurement-boundary",
  });
  return { resolved, hints: [] };
}

interface FinishSketchOptions {
  widthEm?: number;
  remeasured: boolean;
  drawings?: SketchDrawings;
}

/** Loaded only for the preferred-sketch path, after all existing width passes. */
export function finishSketch(
  source: SourceMap,
  start: Sketch,
  existing: ResolvedMap,
  measurer: Measurer,
  { widthEm, remeasured, drawings }: FinishSketchOptions,
) {
  // The old sketch may suggest geometry at an unchanged width. It cannot
  // replace the attachments measured by a different responsive pass.
  if (
    (start.preserveAttachments && remeasured) ||
    start.repairedAttachments ||
    !matchesPublishedAttachments(start, existing)
  )
    return keepMeasuredDrawing(existing);
  const diagnostics = sketchConflicts(start.problem);
  const selected = selectSketch(
    source,
    start.problem,
    start.original,
    existing,
    measurer,
    {
      widthEm,
      drawings,
      maxBends: widthEm === undefined ? resolvedBends(existing) : undefined,
      record: diagnostics.record,
    },
  );
  sketchChoices.set(selected.resolved, selected.choice);
  return {
    resolved: selected.resolved,
    // The selector only publishes the joint drawing if it retains every
    // preferred relation and same-rank group honoured by the existing one.
    hints: diagnostics.hints,
  };
}
