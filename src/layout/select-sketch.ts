import type { ResolvedMap, SourceMap } from "../schema.js";
import type { LayoutProblem } from "./problem.js";
import type { LayoutResult } from "./types.js";
import type { Measurer } from "./ports.js";
import type { RecordSketchConflict } from "./relations/sketch-order.js";
import { proposeJointSketch } from "./propose-joint-sketch.js";
import { measureSketch } from "./sketch-measures.js";
import { compareSketches, type SketchMeasures } from "./sketch-choice.js";

interface SketchSelectionOptions {
  widthEm?: number;
  /** Preserve the natural-size bend guard when the caller needs it. */
  maxBends?: number;
  record?: RecordSketchConflict;
}

/** Compare actual final drawings and retain the chosen reserved geometry.
 * Proposal fallbacks never count as certified joint improvements. This internal
 * selector is ready for the preferred-sketch path, but has no public caller yet. */
export function selectSketch(
  source: SourceMap,
  problem: LayoutProblem,
  original: LayoutResult,
  existing: ResolvedMap,
  measurer: Measurer,
  options: SketchSelectionOptions = {},
) {
  const proposal = proposeJointSketch(
    source,
    problem,
    original,
    measurer,
    options.widthEm,
    options.record,
  );
  const before = measureSketch(source, existing, measurer, options.widthEm);
  const after = measureSketch(
    source,
    proposal.resolved,
    measurer,
    options.widthEm,
  );
  const decision = decideSketch(
    before,
    after,
    proposal.placement !== null,
    options.maxBends,
  );
  return {
    resolved: decision.variant === "joint" ? proposal.resolved : existing,
    choice: {
      ...decision,
      existing: before,
      joint: after,
      counts: proposal.placement?.counts ?? null,
    },
  };
}

function decideSketch(
  existing: SketchMeasures,
  joint: SketchMeasures,
  certified: boolean,
  maxBends?: number,
) {
  const keep = (
    reason: "proposal-rejected" | "bend-limit",
    measures: (keyof SketchMeasures)[],
  ) => ({ variant: "existing" as const, reason, measures });
  if (!certified) return keep("proposal-rejected", []);
  const comparison = compareSketches(existing, joint);
  if (
    comparison.variant === "joint" &&
    maxBends !== undefined &&
    joint.bends > maxBends
  )
    return keep("bend-limit", ["bends"]);
  return comparison;
}
