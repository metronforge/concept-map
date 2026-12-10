import type { SourceMap } from "../schema.js";
import type { Measurer } from "./ports.js";
import type { LayoutProblem } from "./problem.js";
import { acceptScopedSameRank } from "./same-rank-boundary.js";
import type { AlignmentOutcome } from "./same-rank-outcome.js";
import type { StatedSourceAuthority } from "./stated-source-authority.js";

export type FreeRankAuthority = StatedSourceAuthority;

/** A composed call strips stated same-rank requirements from this stage.
 * The standalone caller owns its original scope before reducing the graph. */
export async function withFreeRankAuthority<T>(
  source: SourceMap,
  problem: LayoutProblem,
  measurer: Measurer,
  attempt: (authority?: StatedSourceAuthority) => Promise<T>,
): Promise<T> {
  if (
    !problem.constraints.some(
      (c) => c.kind === "sameRank" && c.origin === "stated",
    )
  )
    return attempt();
  const { prepareStatedSource } = await import("./stated-source-authority.js");
  const authority = prepareStatedSource(source, problem, measurer);
  try {
    return await attempt(authority);
  } finally {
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
