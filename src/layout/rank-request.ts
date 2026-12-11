import type { SourceMap } from "../schema.js";
import type { RouteRefinement } from "./inspect-routes.js";
import { placeSameRank as place } from "./place-same-rank.js";
import type { Measurer, Placer } from "./ports.js";
import { acceptScopedSameRank } from "./same-rank-boundary.js";
import { requireRankAttachments } from "./rank-attachments.js";
import { prepareRankPreferences } from "./rank-preference-request.js";
import type { StatedSourceAuthority } from "./stated-source-authority.js";
import type { LayoutProblem } from "./problem.js";
import { explainSourceExclusion } from "./source-exclusion.js";

/** The graph objective has no alternative representative when every box
 * is pinned. Edges and lanes still need their existing geometry stages. */
function allPinned(problem: LayoutProblem): boolean {
  if (!problem.nodes.length || problem.edges.length || problem.groups.length)
    return false;
  const pinned = new Set(
    problem.constraints.flatMap((constraint) =>
      constraint.kind === "pin" && constraint.strength === "required"
        ? [constraint.node]
        : [],
    ),
  );
  return problem.nodes.every(({ id }) => pinned.has(id));
}

function rankChecks(
  source: SourceMap,
  problem: LayoutProblem,
  authority: StatedSourceAuthority | undefined,
  refinement: RouteRefinement | undefined,
  placer: Placer,
  transaction: Awaited<ReturnType<typeof prepareRankPreferences>>,
): NonNullable<Parameters<typeof place>[5]> {
  const reuse = !refinement && allPinned(problem);
  return {
    selection: transaction,
    reuse(proposal) {
      requireRankAttachments(problem, proposal, placer.name);
      if (!reuse || authority?.reuse(proposal) !== true) return false;
      transaction?.admitBase(proposal);
      return true;
    },
    verifyPins:
      !refinement && !problem.edges.length && !problem.groups.length
        ? authority?.reuse
        : undefined,
    accept: (candidate) =>
      acceptScopedSameRank(
        candidate,
        placer.name,
        // ADR 0034: a refusal is a source contradiction only when the source
        // rows alone contradict each other in the placement state.
        async () => explainSourceExclusion(source, problem),
        problem.groups.length ? "lanes" : "sameRank",
      ),
  };
}

/** Own an eligible exact request outside the standalone graph stage. */
export async function placeSameRank(
  source: SourceMap,
  problem: LayoutProblem,
  placer: Placer,
  measurer: Measurer,
  refinement?: RouteRefinement,
) {
  const { prepareStatedSource } = await import("./stated-source-authority.js");
  const authority = prepareStatedSource(source, problem, measurer);
  let transaction: Awaited<ReturnType<typeof prepareRankPreferences>>;
  try {
    transaction = await prepareRankPreferences(authority, problem, placer.name);
    const outcome = await place(
      source,
      problem,
      placer,
      measurer,
      refinement,
      rankChecks(source, problem, authority, refinement, placer, transaction),
    );
    if (outcome.kind === "placed") {
      requireRankAttachments(problem, outcome.result, placer.name);
      transaction?.publish(outcome.result);
    }
    return outcome;
  } finally {
    transaction?.release();
    authority?.release();
  }
}
