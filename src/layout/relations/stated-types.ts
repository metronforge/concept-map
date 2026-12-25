import type { RelationSystem } from "../math/types.js";
import type { LinearRelation } from "../math/linear.js";
import type { Axis, RowOrigin } from "./stated-rows.js";
import type { StatedHint } from "../types.js";
import type { AttemptCounter } from "../problem.js";
export type Box = readonly [number, number, number, number];
/** One side of a pair of boxes: separated on `axis`, `first` before. */
export interface Side {
  axis: Axis;
  first: string;
}
/** Exact model the certificates speak about. */
export const STATED_MODEL = "concept-map/stated-relations/grid-1-64/v3";
/** Source-hard inputs only; engine coordinates and search limits are not facts. */
export interface StatedProofSource {
  /** Map direction; it decides which axis is the rank axis. */
  direction: "down" | "right";
  /** Default gap along the rank axis, in drawing units. */
  rankGap: number;
  /** Default gap across the rank axis, in drawing units. */
  crossGap: number;
  /** Lanes in source order, each with its member node ids. */
  lanes: { id: string; nodes: readonly string[] }[];
  /** Required pins: exact box centres, with the path of each pin hint. */
  pins: readonly {
    /** Pinned node id. */
    node: string;
    /** Box centre in drawing units. */
    at: readonly [number, number];
    /** Source path of the pin hint. */
    path: string;
  }[];
  /** Same-rank groups that took part, with their strength. */
  sameRank: readonly {
    /** Node ids whose leading edges share the rank coordinate. */
    nodes: readonly string[];
    /** Source path of the hint. */
    path: string;
    /** Only required groups may appear in a contradiction. */
    strength: "required" | "preferred";
  }[];
  /** The stated relation hints the model was built from. */
  hints: readonly Extract<
    StatedHint,
    { kind: "relation" | "align" | "between" | "equalSpacing" }
  >[];
  /** Fixed rules of the exact model, recorded so a proof can be rebuilt. */
  policy: {
    /** Grid ticks per drawing unit. */
    ticksPerUnit: 64;
    /** Box sizes are rounded up to the grid. */
    sizeRounding: "ceil";
    /** Pins fix the exact box centre. */
    pinAnchor: "exact-centre";
    /** Same-rank groups align leading edges. */
    sameRankAnchor: "leading-edge";
    /** Centres enter as doubled values, 2x + size, to stay exact. */
    centreEncoding: "doubled";
    /** Members of neighbouring lanes may touch. */
    laneGap: 0;
    /** Space the source keeps for each empty lane along the rank axis, in
     * drawing units. Room for empty lanes is a conditional engine choice. */
    emptyLaneExtent: 0;
  };
}

/** One axis of the exact model with the origin of every row. */
export interface AxisModel {
  system: RelationSystem;
  rows: LinearRelation[];
  relationOrigins: Map<string, RowOrigin>;
  rowOrigins: RowOrigin[];
  /** Stable ids of the caller rows, in order. */
  rowIds: string[];
}

export interface StatedInput extends AttemptCounter {
  /** A solver using this proposal order cannot cite those lane edges as source facts. */
  proposalReorderedLanes?: boolean;
  /** Public layout may publish a global exclusion only with original evidence. */
  requireOriginalExclusion?: boolean;
  boxes: Readonly<Record<string, Box>>;
  /** Space occupied beyond the two facing box edges, in drawing units. */
  overhang?: (from: string, to: string, axis: number) => number;
  direction: StatedProofSource["direction"];
  /** Lanes in order along the rank axis with members and engine padding. */
  lanes: readonly {
    id: string;
    nodes: readonly string[];
    lead: number;
    trail: number;
  }[];
  /** Required pins: box centres that must not move. */
  pins: StatedProofSource["pins"];
  /** Accepted same-rank groups: leading edges stay equal on the rank axis. */
  sameRank: StatedProofSource["sameRank"];
  /** Preferred pins the drawing so far honours, in a map that also has
   * stated hints: the sketch level of the objective, above closeness to the
   * drawing. Their boxes are free from the start. */
  preferredPins?: readonly {
    node: string;
    /** Box centre in drawing units. */
    at: readonly [number, number];
  }[];
  rankGap: number;
  crossGap: number;
  /** Source paths that contradict each other when the required hints and
   * these preferred hint paths alone enter the placement state (ADR 0034). */
  sourceExclusion?: (
    preferred: readonly string[],
  ) => readonly string[] | undefined;
  /** Sides chosen by the joint search: the pair key `u|v` (sorted) keeps its
   * boxes apart on this axis, in this order, and on no other. */
  sides?: ReadonlyMap<string, Side>;
  maxRows?: number;
  maxNodes?: number;
}

/** One weighted row of a checked Farkas certificate, in source terms. */
export interface CertificateRow {
  /** Source path of the hint, pin, group or lane the row comes from. */
  path: string;
  /** Proofs use only authored (required hints) and contractual rows. */
  tier: "authored" | "contractual" | "conditional";
  strength: "required" | "preferred";
  axis: "x" | "y";
  role:
    | "relation"
    | "align"
    | "between"
    | "spacing"
    | "spacing-minimum"
    | "pin"
    | "same-rank"
    | "separation";
  /** Who stated the row: the author, the map structure or the engine. */
  origin: "authored" | "structural" | "engine";
  /** Stable row id: the hint path and row number, or a structural name. */
  id: string;
  /** A bound is an inequality row; an equality may carry either sign. */
  kind: "bound" | "equality";
  /** A bound read in the opposite direction of an equality's row. */
  reverse?: true;
  /** Exact weight "numerator/denominator": integer numerator and positive
   * denominator, no leading zeros ("-3/2"); anything else fails the check. */
  weight: string;
}
/** A checked proof that the required relations cannot all hold on one axis. */
export interface StatedCertificate {
  /** Version of the exact model the proof speaks about. */
  model: string;
  /** The axis on which the rows contradict each other. */
  axis: CertificateRow["axis"];
  /** Hard source inputs and the exact normalization policy used by the proof. */
  source: StatedProofSource;
  /** Measured width and height, rounded up to exact 1/64-unit ticks. */
  sizes: Record<string, readonly [number, number]>;
  /** Weighted rows whose sum is impossible. */
  rows: CertificateRow[];
}
export type StatedOutcome =
  | {
      status: "placed";
      boxes: Record<string, Box>;
    }
  | { status: "grid"; axis: Axis; paths: string[] }
  | {
      status: "contradiction";
      certificate: StatedCertificate;
      paths: string[];
    }
  | {
      status: "branch";
      axis: Axis;
      paths: string[];
      /** A checked conflict using preferences but no engine rows. */
      preferenceConflict: boolean;
      selectionExcluded?: true;
      /** Keys `u|v` of the engine-ordered pairs in the conflict. */
      pairs?: string[];
      /** Coordinates on this axis of a checked placement of the source rows
       * alone, when one was found: an order to try instead of the engine's. */
      source?: ReadonlyMap<string, number>;
    }
  | { status: "undecided"; axis: Axis; reason: string };

export const rankAxisOf = (input: StatedInput): Axis =>
  input.direction === "right" ? "x" : "y";
export const axisIndex = (axis: Axis) => (axis === "x" ? 0 : 1);

/** Paths of the preferences a trial includes: relations and same-rank groups. */
export function triedPreferences(
  input: StatedInput,
  accepted: readonly { strength: string; path: string }[],
): string[] {
  return [...accepted, ...input.sameRank]
    .filter(({ strength }) => strength === "preferred")
    .map(({ path }) => path);
}
