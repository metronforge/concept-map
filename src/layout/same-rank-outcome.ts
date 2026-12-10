import type { Constraint } from "./problem.js";
import type { LayoutResult } from "./types.js";
import type { BindSketch } from "./relations/sketch-program.js";
import type { RelationSolution } from "./relations/result.js";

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

/** Allow an application owner to stage and admit a route-checked prefix. */
export type TryRankPreference = (
  hint: SameRankHint,
  candidate: () => AlignmentCandidate,
) =>
  | Exclude<AlignmentCandidate, Contradiction>
  | {
      status: "selection-excluded" | "candidate-refused";
      conflicts: readonly string[];
    }
  | undefined;

export interface RankPreferenceChecks {
  readonly bindObjective?: BindSketch;
  readonly attempt: TryRankPreference;
  readonly restoreUnselected: boolean;
  readonly project: (nodes: LayoutResult["nodes"]) => LayoutResult["nodes"];
  readonly admitBase: (base: LayoutResult) => void;
}

/** Resolve and independently inspect a rerouted candidate against the engine
 * drawing. Return arrow ids for contacts or sides, and node ids prefixed
 * with `node:` for broken required pins.
 */
export type InspectRoutes = (candidate: LayoutResult) => readonly string[];
