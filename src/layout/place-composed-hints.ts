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

function profileFor(
  map: SourceMap,
  problem: LayoutProblem,
  measurer: Measurer,
) {
  if (eligibleDifference(map, problem, measurer)) return "difference";
  return exactSlice(map, problem, measurer) ? "singleton" : "stated";
}

async function prepareAuthority(
  map: SourceMap,
  problem: LayoutProblem,
  measurer: Measurer,
  refinement?: RouteRefinement,
) {
  const { prepareStatedSource } = await import("./stated-source-authority.js");
  return prepareStatedSource(
    map,
    problem,
    measurer,
    refinement ? "stated" : profileFor(map, problem, measurer),
  );
}

async function prepare(
  authority: Awaited<ReturnType<typeof prepareAuthority>>,
) {
  if (!authority) return undefined;
  if (authority.profile === "difference") {
    const { prepareMeasuredDifference } =
      await import("./difference/placement.js");
    return prepareMeasuredDifference(authority.request);
  }
  if (authority.profile === "singleton") {
    const { prepareMeasuredExact } = await import("./exact/placement.js");
    return prepareMeasuredExact(authority.request);
  }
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
  if (!refinement && !exact && authority?.reuse(outcome.result)) return outcome;
  const { placeRelations, routeStatedFallback } =
    await import("./place-stated-request.js");
  const preferences =
    authority &&
    problem.constraints.some(
      (c) =>
        c.origin === "stated" &&
        c.strength === "preferred" &&
        (c.kind === "sameRank" || isStatedRelation(c)),
    )
      ? (await import("./stated-preferences.js")).selectMeasuredPreferences
      : undefined;
  return placeRelations(
    map,
    problem,
    outcome,
    measurer,
    routeStatedFallback,
    refinement,
    authority,
    preferences,
  );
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
  const authority = await prepareAuthority(map, problem, measurer, refinement);
  try {
    const exact = await prepare(authority);
    const outcome = await runOther(
      map,
      stageProblem(problem),
      placer,
      measurer,
      refinement,
      sizingWidthEm,
      true,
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
  }
}
