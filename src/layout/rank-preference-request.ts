import type { LayoutProblem } from "./problem.js";
import type { StatedSourceAuthority } from "./stated-source-authority.js";

/** Load transaction policy only for a measured standalone preference batch. */
export async function prepareRankPreferences(
  authority: StatedSourceAuthority | undefined,
  problem: LayoutProblem,
  placer: string,
) {
  if (!authority) return;
  const preferences = problem.constraints.some(
    (hint) =>
      hint.kind === "sameRank" &&
      hint.strength === "preferred" &&
      hint.origin === "stated",
  );
  if (!preferences && !authority.compiled.model.ledger.groups.length) return;
  const { beginRankPreferences } = await import("./rank-preferences.js");
  return beginRankPreferences(authority, placer, preferences, problem);
}

export type RankPreferenceTrial = Awaited<
  ReturnType<typeof prepareRankPreferences>
>;
