import type { Constraint } from "./problem.js";
import type {
  AlignmentCandidate,
  AlignmentOutcome,
  DroppedHint,
} from "./same-rank-outcome.js";

/** Required groups take priority; compatible preferences follow source order.
 * Every retry starts at engine coordinates, so rejected hints leave no moves.
 */
export function selectRankHints(
  constraints: Constraint[],
  attempt: (accepted: Constraint[]) => AlignmentCandidate,
): AlignmentOutcome {
  const accepted = constraints.filter(
    (c) => c.kind !== "sameRank" || c.strength === "required",
  );
  const base = attempt(accepted);
  if (base.status !== "determined") return base;
  let aligned = base;
  const dropped: DroppedHint[] = [];
  for (const hint of constraints) {
    if (hint.kind !== "sameRank" || hint.strength !== "preferred") continue;
    accepted.push(hint);
    const candidate = attempt(accepted);
    if (candidate.status === "determined") aligned = candidate;
    else {
      accepted.pop();
      dropped.push(dropRankHint(hint, candidate));
    }
  }
  return { ...aligned, dropped };
}

function dropRankHint(
  hint: DroppedHint["hint"],
  candidate: Exclude<AlignmentCandidate, { status: "determined" }>,
): DroppedHint {
  if (candidate.status === "contradictory")
    return {
      hint,
      reason: "contradiction",
      conflicts: candidate.cycle.map(({ id }) => id),
      witness: candidate,
    };
  return { hint, reason: "unsupported", conflicts: candidate.conflicts };
}
