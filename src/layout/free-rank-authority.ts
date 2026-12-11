import type { SourceMap } from "../schema.js";
import type { PlacementOutcome } from "./outcomes.js";
import type { LayoutProblem } from "./problem.js";
import { acceptScopedSameRank } from "./same-rank-boundary.js";
import type { AlignmentOutcome } from "./same-rank-outcome.js";
import { explainSourceExclusion } from "./source-exclusion.js";

export type FreeRankContext = {
  /** Source paths that contradict each other without engine rows. */
  explain?: (preferred?: readonly string[]) => readonly string[] | undefined;
};

/** A composed call strips stated same-rank requirements from this stage.
 * The standalone caller explains its refusals from the source rows. */
export async function withFreeRankAuthority(
  source: SourceMap,
  problem: LayoutProblem,
  deferred: boolean | undefined,
  attempt: (context?: FreeRankContext) => Promise<PlacementOutcome>,
): Promise<PlacementOutcome> {
  if (
    deferred ||
    (!problem.groups.length &&
      !problem.constraints.some(
        (c) => c.kind === "sameRank" && c.origin === "stated",
      ))
  )
    return attempt();
  return attempt({
    explain: (preferred) => explainSourceExclusion(source, problem, preferred),
  });
}

/** A refusal is a source contradiction only when the source rows alone,
 * in the placement state, contradict each other (ADR 0034). */
export function acceptFreeRank(
  outcome: AlignmentOutcome,
  context: FreeRankContext | undefined,
) {
  const explain = context?.explain;
  return acceptScopedSameRank(
    outcome,
    "free alignment",
    explain && (async (preferred) => explain(preferred)),
    "sameRank",
  );
}

export function alignRanks(problem: LayoutProblem) {
  return problem.constraints.some((c) => c.kind === "sameRank");
}
