import type { SourceMap } from "../schema.js";
import type { PlacementOutcome } from "./outcomes.js";
import {
  prepareRankPreferences,
  type RankPreferenceTrial,
} from "./rank-preference-request.js";
import type { Measurer } from "./ports.js";
import type { LayoutProblem } from "./problem.js";
import { acceptScopedSameRank } from "./same-rank-boundary.js";
import type { AlignmentOutcome } from "./same-rank-outcome.js";
import type { StatedSourceAuthority } from "./stated-source-authority.js";

export type FreeRankContext = {
  authority?: StatedSourceAuthority;
  transaction?: RankPreferenceTrial;
};

/** A composed call strips stated same-rank requirements from this stage.
 * The standalone caller owns its original scope before reducing the graph. */
export async function withFreeRankAuthority(
  source: SourceMap,
  problem: LayoutProblem,
  measurer: Measurer,
  placer: string,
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
  const { prepareStatedSource } = await import("./stated-source-authority.js");
  const authority = prepareStatedSource(source, problem, measurer);
  let transaction: RankPreferenceTrial;
  try {
    transaction = await prepareRankPreferences(authority, problem, placer);
    const result = await attempt({ authority, transaction });
    if (result.kind === "placed") transaction?.publish(result.result);
    return result;
  } finally {
    transaction?.release();
    authority?.release();
  }
}

export function acceptFreeRank(
  outcome: AlignmentOutcome,
  authority: StatedSourceAuthority | undefined,
) {
  return acceptScopedSameRank(
    outcome,
    "free alignment",
    authority &&
      (async () => {
        const { proveRankExclusion } = await import("./rank-source-proof.js");
        return proveRankExclusion(authority.compiled.scope, authority.budget);
      }),
    "sameRank",
  );
}

export function alignRanks(
  problem: LayoutProblem,
  context: FreeRankContext | undefined,
) {
  return (
    context?.transaction ||
    problem.constraints.some((c) => c.kind === "sameRank")
  );
}
