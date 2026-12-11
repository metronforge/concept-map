import type { SourceMap } from "../schema.js";
import type { LayoutProblem } from "./problem.js";
import type { Measurer, Placer } from "./ports.js";
import type { RouteRefinement } from "./inspect-routes.js";
import { supportedBy } from "./place.js";
import { placeOthers } from "./place-other-hints.js";
import { isStatedRelation } from "./problem.js";

import { has, stated } from "./hints.js";

/** One stage handles a map whose hints all belong to it. Required pins,
 * same-rank groups and stated relations always go through the placement
 * state after the engine, free or sketch stage has drawn the rest. */
function composed(problem: LayoutProblem): boolean {
  const requiredPin = has(problem, stated("pin", "required"));
  const preferredPin = has(problem, stated("pin", "preferred"));
  const free = has(problem, stated("free"));
  const sameRank = has(problem, stated("sameRank"));
  return (
    has(problem, isStatedRelation) ||
    requiredPin ||
    sameRank ||
    (preferredPin && free)
  );
}

/** With preferred pins, free arrows go to the engine. A preferred free arrow
 * the engine cannot honour is dropped before the stage is chosen, so the
 * dropped hint leaves the drawing as if it were absent. */
export async function placeWithHints(
  map: SourceMap,
  problem: LayoutProblem,
  placer: Placer,
  measurer: Measurer,
  refinement?: RouteRefinement,
  sizingWidthEm?: number,
) {
  const dropped = has(problem, stated("pin", "preferred"))
    ? problem.constraints.filter(
        (c) => stated("free", "preferred")(c) && !supportedBy(placer, c),
      )
    : [];
  const kept = dropped.length
    ? {
        ...problem,
        constraints: problem.constraints.filter((c) => !dropped.includes(c)),
      }
    : problem;
  const args = [
    map,
    kept,
    placer,
    measurer,
    refinement,
    sizingWidthEm,
  ] as const;
  const outcome = composed(kept)
    ? await (
        await import("./place-composed-hints.js")
      ).placeComposed(placeOthers, ...args)
    : await placeOthers(...args);
  return dropped.length && outcome.kind === "placed"
    ? { ...outcome, unsupported: [...outcome.unsupported, ...dropped] }
    : outcome;
}
