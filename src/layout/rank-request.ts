import type { SourceMap } from "../schema.js";
import type { RouteRefinement } from "./inspect-routes.js";
import { placeSameRank as place } from "./place-same-rank.js";
import type { Measurer, Placer } from "./ports.js";
import { acceptScopedSameRank } from "./same-rank-boundary.js";
import { requireRankAttachments } from "./rank-attachments.js";
import type { LayoutProblem } from "./problem.js";
import { explainSourceExclusion } from "./source-exclusion.js";

function rankChecks(
  source: SourceMap,
  problem: LayoutProblem,
  placer: Placer,
): NonNullable<Parameters<typeof place>[5]> {
  return {
    reuse(proposal) {
      requireRankAttachments(problem, proposal, placer.name);
      return false;
    },
    accept: (candidate) =>
      acceptScopedSameRank(
        candidate,
        placer.name,
        // ADR 0034: a refusal is a source contradiction only when the source
        // rows alone contradict each other in the placement state.
        async (preferred) => explainSourceExclusion(source, problem, preferred),
        problem.groups.length ? "lanes" : "sameRank",
      ),
  };
}

/** Place a same-rank request; refusals are explained from the source rows. */
export async function placeSameRank(
  source: SourceMap,
  problem: LayoutProblem,
  placer: Placer,
  measurer: Measurer,
  refinement?: RouteRefinement,
) {
  const outcome = await place(
    source,
    problem,
    placer,
    measurer,
    refinement,
    rankChecks(source, problem, placer),
  );
  if (outcome.kind === "placed")
    requireRankAttachments(problem, outcome.result, placer.name);
  return outcome;
}
