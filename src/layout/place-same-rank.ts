import type { SourceMap } from "../schema.js";
import type { LayoutProblem } from "./problem.js";
import type { Placer, Measurer } from "./ports.js";
import type { PlacementOutcome } from "./outcomes.js";
import type { LayoutResult } from "./types.js";
import { place } from "./place.js";
import { problemGraph } from "./build-problem.js";
import { alignSameRank } from "./same-rank.js";
import type { acceptScopedSameRank } from "./same-rank-boundary.js";
import { createRouteInspector } from "./inspect-routes.js";
import type {
  AlignmentOutcome,
  RankPreferenceChecks,
} from "./same-rank-outcome.js";
import type { RouteRefinement } from "./inspect-routes.js";

interface RankChecks {
  readonly selection?: RankPreferenceChecks;
  readonly reuse?: (proposal: LayoutResult) => boolean;
  readonly verifyPins?: (candidate: LayoutResult) => boolean;
  readonly accept: (
    candidate: AlignmentOutcome,
  ) => ReturnType<typeof acceptScopedSameRank>;
}

/** Same-rank is a pipeline capability, not an engine rank option. Keep the
 * solver and route inspection behind this on-demand entry.
 */
export async function placeSameRank(
  source: SourceMap,
  problem: LayoutProblem,
  placer: Placer,
  measurer: Measurer,
  refinement: RouteRefinement | undefined,
  checks: RankChecks,
): Promise<PlacementOutcome> {
  const outcome = await propose(problem, placer);
  if (outcome.kind !== "placed" || checks.reuse?.(outcome.result))
    return outcome;
  return align(source, problem, outcome, measurer, refinement, checks);
}

function propose(problem: LayoutProblem, placer: Placer) {
  return place(
    {
      ...problem,
      constraints: problem.constraints.filter(
        (c) =>
          c.kind !== "sameRank" &&
          !(c.kind === "pin" && c.strength === "required"),
      ),
    },
    placer,
  );
}

async function align(
  source: SourceMap,
  problem: LayoutProblem,
  outcome: Extract<PlacementOutcome, { kind: "placed" }>,
  measurer: Measurer,
  refinement: RouteRefinement | undefined,
  checks: RankChecks,
): Promise<PlacementOutcome> {
  const graph = problemGraph(problem);
  const candidate = alignSameRank(
    problem,
    graph,
    outcome.result,
    64,
    32,
    createRouteInspector(
      source,
      graph,
      outcome.result,
      measurer,
      refinement,
      problem.constraints,
      checks.verifyPins,
    ),
    checks.selection,
  );
  const aligned = await checks.accept(candidate);
  return { ...outcome, result: aligned.result, dropped: aligned.unsupported };
}
