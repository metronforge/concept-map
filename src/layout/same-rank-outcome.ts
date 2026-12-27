import type { Constraint } from "./problem.js";
import type { LayoutResult, UnsupportedHint } from "./types.js";
import type { RelationSolution } from "./math/result.js";

type Contradiction = Extract<RelationSolution, { status: "contradictory" }>;
export type SameRankHint = Extract<Constraint, { kind: "sameRank" }>;
export type DroppedHint = {
  hint: SameRankHint;
  conflicts: readonly string[];
} & (
  | { reason: "contradiction"; witness: Contradiction; sourceChecked?: never }
  | { reason: "contradiction"; witness?: never; sourceChecked: true }
  | { reason: "unsupported"; witness?: never; sourceChecked?: never }
);
export type AlignmentCandidate =
  | (Contradiction & { hints: readonly SameRankHint[]; message: string })
  | {
      status: "routing-failed";
      hints: readonly SameRankHint[];
      conflicts: readonly string[];
      message: string;
    }
  | { status: "determined"; result: LayoutResult };
export type AlignmentOutcome =
  | Exclude<AlignmentCandidate, { status: "determined" }>
  | { status: "determined"; result: LayoutResult; dropped: DroppedHint[] };

/** Keep the direct conflicts apart from crossing evidence until a retry
 * or a hint report needs the full list. A count alone can still refuse. */
export interface CrossingRefusal {
  addsHardDefects?: boolean;
  defects?: UnsupportedHint["defects"];
  crossing?: { conflicts: string[] };
}
export type RouteInspection = readonly string[] | null;
export type InspectRoutes<T = LayoutResult> = (
  candidate: T,
  refusal?: CrossingRefusal,
) => RouteInspection;
