import type { ConstraintVerdict } from "../problem.js";
import type { LabelMeasurer } from "../types.js";

/**
 * `clear`: the gap is at least the margin. `defect`: the shapes overlap by
 * more than the tolerance. `tight`: in between. Browsers place text a fraction
 * of a pixel apart, so a single threshold would flip between them.
 */
export type Band = "clear" | "tight" | "defect";

/** Two drawn things that are too close. Only tight and defect contacts are listed. */
export interface Contact {
  /** What is covered or crowded, such as `label:pay` or `step:pay`. */
  a: string;
  /** What covers it, such as `line:serve`, `node:barista` or `step:serve`. */
  b: string;
  band: Exclude<Band, "clear">;
  /** Gap in em of arrow-label text; negative when the two overlap. */
  gap: number;
  /** Measurement allowance on either side of gap, in em; omitted when exact. */
  uncertainty?: number;
  /** For two step numbers: a scenario, and a step unless in whole-map mode,
   * where both are painted. */
  when?: { scenario: string; step?: string };
}

/**
 * Separate facts about a drawn map. They are not a score: hard defects
 * decide first, then the author's eye.
 */
export interface LayoutReport {
  /** Independent verdicts for required map constraints. */
  constraints: ConstraintVerdict[];
  /** Hard contacts, overlapping boxes, broken routes and broken required constraints. */
  hard: number;
  /** IDs of objects crossing any viewport edge, one hard defect per object. */
  viewport: string[];
  /** Places where two arrows pass through each other. */
  crossings: { count: number; pairs: [string, string][] };
  /** Arrow labels covered by other labels, lines or boxes. */
  labels: { labels: Contact[]; lines: Contact[]; boxes: Contact[] };
  /** Step numbers over labels, boxes or each other. */
  steps: { labels: Contact[]; boxes: Contact[]; steps: Contact[] };
  /**
   * `boxes`: arrows, loops included, that pass over a box they do not
   * connect. `shared`: pairs of arrows that run along the same line for more
   * than one unit, except a stub at a box both arrows connect (two loops on
   * one box always count). Each shared pair is one hard defect.
   */
  lines: {
    boxes: Contact[];
    shared: import("./shared-segments.js").SharedSegment[];
    /** Slanted arrows in an opted-in drawing, ordered by edge. Advisory only. */
    slanted?: string[];
  };
  /**
   * Pairs of boxes that overlap by more than 1/128 unit in both directions;
   * touching edges are not overlaps. Each pair is one hard defect.
   */
  overlaps: import("./node-overlaps.js").NodeOverlap[];
  /**
   * Arrows whose route is empty, broken into separate pieces, ends more than
   * 0.4 em from its box, or runs inside its own box by more than the tolerance.
   * Each entry is one hard defect.
   */
  routes: import("./edge-routes.js").RouteDefect[];
  /**
   * Arrows of the first scenario that go in the reading direction (down or
   * right): its flow, or the arrows of its steps when it has no flow. Loops on
   * one box are not counted in the existing fields. `nonReturn` excludes
   * stated or derived free edges; `returns` judges them separately and counts self-loops.
   * Each share is null when there is no non-self arrow in its denominator.
   */
  reading: {
    edges: number;
    forward: number;
    share: number | null;
    /** First-scenario traversals excluding stated or derived free (return) edges. */
    nonReturn: { edges: number; forward: number; share: number | null };
    /** Non-self returns travelled against the reading direction; loops separate. */
    returns: {
      edges: number;
      backward: number;
      share: number | null;
      selfLoops: number;
    };
  };
  /** Hints for steps with current nodes where neither end of a played arrow is current. */
  backgroundArrows: { scenario: string; step: string; edge: string }[];
  /** Size of the drawing in em of arrow-label text, at the text's own size. */
  text: { width: number; height: number };
}

export interface CheckOptions {
  /** Text measurement; the built-in font table by default. */
  measureLabel?: LabelMeasurer | import("../ports.js").Measurer;
  /** Font size of arrow labels in map units, finite and positive; every threshold
   * is relative to it. Invalid thresholds throw `RangeError`. */
  textSize?: number;
  /** Minimum clear gap, in em, finite and non-negative. Default 0.25. */
  margin?: number;
  /** Largest overlap that is still `tight`, in em, finite and non-negative. Default 0.1. */
  tolerance?: number;
}
