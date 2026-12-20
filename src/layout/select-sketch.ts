import type { ResolvedMap, SourceMap } from "../schema.js";
import type { LayoutProblem } from "./problem.js";
import type { LayoutResult } from "./types.js";
import type { Measurer } from "./ports.js";
import type { RecordSketchConflict } from "./relations/sketch-order.js";
import { proposeJointSketch } from "./propose-joint-sketch.js";
import { losesPreferences } from "./sketch-preferences.js";
import { measureSketch } from "./sketch-measures.js";
import { compareSketches, type SketchMeasures } from "./sketch-choice.js";
import type { SketchDrawings } from "./sketch-drawings.js";

interface SketchSelectionOptions {
  drawings?: SketchDrawings;
  widthEm?: number;
  /** Preserve the natural-size bend guard when the caller needs it. */
  maxBends?: number;
  record?: RecordSketchConflict;
}

/** Compare actual final drawings and retain the chosen reserved geometry.
 * Proposal fallbacks never count as certified joint improvements. */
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
    existing,
    options.drawings,
  );
  const score = (map: ResolvedMap) =>
    measureSketch(source, map, measurer, options.widthEm);
  const before = score(existing);
  const after = score(proposal.resolved);
  const accepted = proposal.placement && proposal.accepted;
  const decision = keepPreferences(
    decideSketch(before, after, accepted, options.maxBends),
    source,
    existing,
    proposal.resolved,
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

/** A joint win that undoes an honoured preference keeps the existing drawing. */
function keepPreferences(
  chosen: ReturnType<typeof decideSketch>,
  source: SourceMap,
  existing: ResolvedMap,
  proposal: ResolvedMap,
) {
  return chosen.variant === "joint" &&
    losesPreferences(source, existing, proposal)
    ? {
        ...chosen,
        variant: "existing" as const,
        reason: "loses-preferences" as const,
      }
    : chosen;
}

function decideSketch(
  existing: SketchMeasures,
  joint: SketchMeasures,
  accepted: boolean | null,
  maxBends?: number,
) {
  const keep = (
    reason: "proposal-rejected" | "bend-limit",
    measures: (keyof SketchMeasures)[],
  ) => ({ variant: "existing" as const, reason, measures });
  const comparison = compareSketches(existing, joint);
  if (accepted === null || (!accepted && comparison.variant === "joint"))
    return keep("proposal-rejected", []);
  if (
    comparison.variant === "joint" &&
    maxBends !== undefined &&
    joint.bends > maxBends
  )
    return keep("bend-limit", ["bends"]);
  return comparison;
}
