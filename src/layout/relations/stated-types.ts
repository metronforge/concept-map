import type { Axis, RowOrigin } from "./stated-rows.js";

export type Box = readonly [number, number, number, number];
/** Exact model the certificates speak about. */
export const STATED_MODEL = "concept-map/stated-relations/grid-1-64/v2";

export interface StatedInput {
  boxes: Readonly<Record<string, Box>>;
  direction: "down" | "right";
  /** Lanes in order along the rank axis with members and engine padding. */
  lanes: readonly {
    id: string;
    nodes: readonly string[];
    lead: number;
    trail: number;
  }[];
  /** Required pins: box centres that must not move. */
  pins: readonly {
    node: string;
    at: readonly [number, number];
    path: string;
  }[];
  /** Accepted same-rank groups: leading edges stay equal on the rank axis. */
  sameRank: readonly {
    nodes: readonly string[];
    path: string;
    strength: "required" | "preferred";
  }[];
  rankGap: number;
  crossGap: number;
  maxRows?: number;
  maxNodes?: number;
}

/** One weighted row of a checked Farkas certificate, in source terms. */
export interface CertificateRow extends RowOrigin {
  /** Stable row id: the hint path and row number, or a structural name. */
  id: string;
  kind: "bound" | "equality";
  /** A bound read in the opposite direction of an equality's row. */
  reverse?: true;
  /** Exact weight as "numerator/denominator". */
  weight: string;
}
export interface StatedCertificate {
  model: string;
  axis: Axis;
  /** Measured width and height, rounded up to exact 1/64-unit ticks. */
  sizes: Record<string, readonly [number, number]>;
  rows: CertificateRow[];
}
export type StatedOutcome =
  | { status: "placed"; boxes: Record<string, Box> }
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
    }
  | { status: "undecided"; axis: Axis; reason: string };

export const rankAxisOf = (input: StatedInput): Axis =>
  input.direction === "right" ? "x" : "y";
export const axisIndex = (axis: Axis) => (axis === "x" ? 0 : 1);
