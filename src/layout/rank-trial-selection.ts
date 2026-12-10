import type { Constraint } from "./problem.js";
import type {
  AlignmentCandidate,
  AlignmentOutcome,
  DroppedHint,
  RankPreferenceChecks,
  TryRankPreference,
} from "./same-rank-outcome.js";
import type { LayoutResult } from "./types.js";

/** Required groups take priority; compatible preferences follow source order.
 * Every retry starts at engine coordinates, so rejected hints leave no moves.
 */
export function selectRankHints(
  constraints: Constraint[],
  attempt: (accepted: Constraint[]) => AlignmentCandidate,
  selection?: {
    trial: RankPreferenceChecks;
    repair: (base: LayoutResult, accepted: Constraint[]) => AlignmentCandidate;
  },
): AlignmentOutcome {
  const accepted = constraints.filter(
    (c) => c.kind !== "sameRank" || c.strength === "required",
  );
  const raw = attempt(accepted);
  if (raw.status !== "determined") return raw;
  const base = selection ? selection.repair(raw.result, accepted) : raw;
  if (base.status !== "determined") return base;
  let aligned = base;
  const dropped: DroppedHint[] = [];
  const trial = selection?.trial;
  for (const hint of constraints) {
    if (hint.kind !== "sameRank" || hint.strength !== "preferred") continue;
    accepted.push(hint);
    const candidate = trial
      ? trial.attempt(hint, () => attempt(accepted))
      : attempt(accepted);
    if (candidate?.status === "determined") aligned = candidate;
    else {
      accepted.pop();
      dropped.push(dropRankHint(hint, candidate));
    }
  }
  return {
    ...(aligned === base && trial?.restoreUnselected ? raw : aligned),
    dropped,
  };
}

function dropRankHint(
  hint: DroppedHint["hint"],
  candidate: Exclude<
    AlignmentCandidate | ReturnType<TryRankPreference>,
    { status: "determined" }
  >,
): DroppedHint {
  if (candidate?.status === "contradictory")
    return {
      hint,
      reason: "contradiction",
      conflicts: candidate.cycle.map(({ id }) => id),
      witness: candidate,
    };
  if (candidate?.status === "selection-excluded")
    return {
      hint,
      reason: "contradiction",
      conflicts: candidate.conflicts,
      sourceChecked: true,
    };
  return { hint, reason: "unsupported", conflicts: candidate?.conflicts ?? [] };
}
