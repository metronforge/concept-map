import type { AlignmentOutcome } from "./same-rank-outcome.js";
import type { UnsupportedHint } from "./types.js";
import {
  ResultRejectedError,
  SameRankContradictionError,
  SameRankRoutingError,
} from "./errors.js";

/** Internal boundary for the lazy alignment stage. Convert checked witnesses
 * to source references; expose stated-hint diagnostics to the callback.
 */
export function acceptSameRank(
  outcome: AlignmentOutcome,
  sourceConflicts?: readonly string[],
  sourceOnly = false,
) {
  if (outcome.status === "contradictory")
    throw new SameRankContradictionError({
      status: outcome.status,
      hints: sourceConflicts
        ? outcome.hints.filter(
            ({ path }) => path && sourceConflicts.includes(path),
          )
        : outcome.hints,
      conflicts: sourceConflicts ?? [
        ...new Set(outcome.cycle.map((source) => source.id)),
      ],
      message: sourceConflicts
        ? `Conflicting same-rank relations: ${sourceConflicts.join(", ")}`
        : outcome.message,
    });
  if (outcome.status === "routing-failed")
    throw new SameRankRoutingError(outcome);
  const unsupported = outcome.dropped.flatMap(
    ({ hint, reason, conflicts, sourceChecked }): UnsupportedHint[] => {
      if (hint.origin !== "stated" || hint.path === undefined) return [];
      return [
        {
          ...hint,
          origin: "stated",
          path: hint.path,
          nodes: [...hint.nodes],
          reason: sourceOnly && !sourceChecked ? "unsupported" : reason,
          conflicts: [...conflicts],
        },
      ];
    },
  );
  return { result: outcome.result, unsupported };
}

/** Convert a candidate-local failure unless the issued source scope was proved empty. */
export async function acceptScopedSameRank(
  outcome: AlignmentOutcome,
  placer: string,
  proveExclusion?: () => Promise<readonly string[] | undefined>,
  constraint = "lanes",
) {
  if (outcome.status !== "contradictory")
    return acceptSameRank(outcome, undefined, true);
  const conflicts = await proveExclusion?.();
  if (!conflicts)
    throw new ResultRejectedError({
      placer,
      constraint,
      message: "The proposed drawing left no checked same-rank placement",
    });
  return acceptSameRank(outcome, conflicts);
}
