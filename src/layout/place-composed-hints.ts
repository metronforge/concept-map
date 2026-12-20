import type { SourceMap } from "../schema.js";
import type { LayoutProblem } from "./problem.js";
import { isStatedRelation } from "./problem.js";
import type { Measurer, Placer } from "./ports.js";
import type { RouteRefinement } from "./inspect-routes.js";
import type { placeOthers } from "./place-other-hints.js";
import { deferredToPlacement } from "./drawing-constraints.js";

function stageProblem(problem: LayoutProblem): LayoutProblem {
  return {
    ...problem,
    constraints: problem.constraints.filter(
      (c) =>
        !deferredToPlacement.includes(c.kind) ||
        (c.origin !== "stated" && !isStatedRelation(c)) ||
        (c.kind === "pin" && c.strength === "preferred"),
    ),
  };
}

type Outcome = Awaited<ReturnType<typeof placeOthers>>;

async function finishPlacement(
  map: SourceMap,
  problem: LayoutProblem,
  outcome: Outcome,
  measurer: Measurer,
  refinement?: RouteRefinement,
) {
  if (outcome.kind !== "placed") return outcome;
  const { placeRelations, routeStatedFallback } =
    await import("./place-stated-request.js");
  return placeRelations(
    map,
    problem,
    outcome,
    measurer,
    routeStatedFallback,
    refinement,
  );
}

/** The other hints are placed first; stated relations, required pins and
 * same-rank groups then go through the placement state (ADR 0034). */
export async function placeComposed(
  runOther: typeof placeOthers,
  map: SourceMap,
  problem: LayoutProblem,
  placer: Placer,
  measurer: Measurer,
  refinement?: RouteRefinement,
  sizingWidthEm?: number,
) {
  const outcome = await runOther(
    map,
    stageProblem(problem),
    placer,
    measurer,
    refinement,
    sizingWidthEm,
    true,
  );
  if (problem.constraints.some(isStatedRelation))
    return finishPlacement(map, problem, outcome, measurer, refinement);
  try {
    return await finishPlacement(map, problem, outcome, measurer, refinement);
  } catch (error) {
    const { asRankError } = await import("./rank-errors.js");
    throw asRankError(error, map, problem, placer.name);
  }
}
