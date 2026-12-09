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
  try {
    const outcome = await runOther(
      map,
      stageProblem(problem),
      placer,
      measurer,
      refinement,
      sizingWidthEm,
    );
    if (outcome.kind !== "placed") return outcome;
    const admitted =
      exact?.kind === "member" ? exact.accept(outcome.result) : undefined;
    if (admitted) return { ...outcome, result: admitted };
    const { placeRelations } = await import("./place-relations.js");
    return placeRelations(map, problem, outcome, measurer, refinement);
  } finally {
    if (exact && "release" in exact) exact.release();
  }
}
