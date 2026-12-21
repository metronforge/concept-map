import type { Constraint } from "./problem.js";
import type { LayoutResult } from "./types.js";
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

/** An empty list accepts the route. A refusal lists the conflicts it can
 * name (including `node:` for pins), or null if it has only a count. */
export type RouteInspection = readonly string[] | null;
export type InspectRoutes = (candidate: LayoutResult) => RouteInspection;
