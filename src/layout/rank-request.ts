import type { SourceMap } from "../schema.js";
import type { RouteRefinement } from "./inspect-routes.js";
import { placeSameRank as place } from "./place-same-rank.js";
import type { Measurer, Placer } from "./ports.js";
import { requireRankAttachments } from "./rank-attachments.js";
import type { LayoutProblem } from "./problem.js";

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
  try {
    const reuse = !refinement && allPinned(problem);
    const outcome = await place(source, problem, placer, measurer, refinement, {
      reuse(proposal) {
        requireRankAttachments(problem, proposal, placer.name);
        return reuse && authority?.reuse(proposal) === true;
      },
      verifyPins:
        !refinement && !problem.edges.length && !problem.groups.length
          ? authority?.reuse
          : undefined,
      ...(authority
        ? {
            proveExclusion: async () => {
              const { proveRankExclusion } =
                await import("./rank-source-proof.js");
              return proveRankExclusion(
                authority.compiled.scope,
                authority.budget,
              );
            },
          }
        : {}),
    });
    if (outcome.kind === "placed")
      requireRankAttachments(problem, outcome.result, placer.name);
    return outcome;
  } finally {
    authority?.release();
  }
}
