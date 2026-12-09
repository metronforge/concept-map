import type { SourceMap } from "../schema.js";
import type { LayoutProblem } from "./problem.js";
import { isStatedRelation } from "./problem.js";
import type { Measurer, Placer } from "./ports.js";
import type { RouteRefinement } from "./inspect-routes.js";
import type { placeOthers } from "./place-other-hints.js";
import { eligibleDifference } from "./difference/envelope.js";
import { exactSlice } from "./exact/envelope.js";

function stageProblem(problem: LayoutProblem): LayoutProblem {
  return {
    ...problem,
    constraints: problem.constraints.filter(
      (c) =>
        !isStatedRelation(c) &&
        !(
          c.origin === "stated" &&
          (c.kind === "sameRank" ||
            (c.kind === "pin" && c.strength === "required"))
        ),
    ),
  };
}

async function prepare(
  map: SourceMap,
  problem: LayoutProblem,
  measurer: Measurer,
  refinement?: RouteRefinement,
) {
  return eligibleDifference(map, problem, measurer, refinement)
    ? (await import("./difference/placement.js")).prepareDifference(
        map,
        problem,
        measurer,
      )
    : exactSlice(map, problem, measurer, refinement)
      ? (await import("./exact/placement.js")).prepareExact(
          map,
          problem,
          measurer,
          refinement,
        )
      : undefined;
}

async function prepareAuthority(
  map: SourceMap,
  problem: LayoutProblem,
  measurer: Measurer,
  exact: Awaited<ReturnType<typeof prepare>>,
  refinement?: RouteRefinement,
) {
  if (exact !== undefined || refinement) return undefined;
  const { prepareStatedSource } = await import("./stated-source-authority.js");
  return prepareStatedSource(map, problem, measurer);
}

type Outcome = Awaited<ReturnType<typeof placeOthers>>;

async function finishPlacement(
  map: SourceMap,
  problem: LayoutProblem,
  outcome: Outcome,
  measurer: Measurer,
  exact: Awaited<ReturnType<typeof prepare>>,
  authority: Awaited<ReturnType<typeof prepareAuthority>>,
  refinement?: RouteRefinement,
) {
  if (outcome.kind !== "placed") return outcome;
  const admitted =
    exact?.kind === "member" ? exact.accept(outcome.result) : undefined;
  if (admitted) return { ...outcome, result: admitted };
  if (authority?.reuse(outcome.result)) return outcome;
  const { placeRelations } = await import("./place-relations.js");
  return placeRelations(map, problem, outcome, measurer, refinement, authority);
}

/** Comparison happens under the original stage proposal. The exact path
 * never turns a failed or unsupported proposal into mathematical evidence. */
export async function placeComposed(
  runOther: typeof placeOthers,
  map: SourceMap,
  problem: LayoutProblem,
  placer: Placer,
  measurer: Measurer,
  refinement?: RouteRefinement,
  sizingWidthEm?: number,
) {
  const exact = await prepare(map, problem, measurer, refinement);
  const authority = await prepareAuthority(
    map,
    problem,
    measurer,
    exact,
    refinement,
  );
  try {
    const outcome = await runOther(
      map,
      stageProblem(problem),
      placer,
      measurer,
      refinement,
      sizingWidthEm,
    );
    return await finishPlacement(
      map,
      problem,
      outcome,
      measurer,
      exact,
      authority,
      refinement,
    );
  } finally {
    authority?.release();
    if (exact && "release" in exact) exact.release();
  }
}
