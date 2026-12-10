import type { SourceMap } from "../schema.js";
import type { LayoutProblem } from "./problem.js";
import type { Measurer, Placer } from "./ports.js";
import type { RouteRefinement } from "./inspect-routes.js";
import { place } from "./place.js";

import { has, stated } from "./hints.js";

/** Choose the stage from the constraints it receives. Preferred pins keep
 * the sketch stage; free arrows otherwise take the free stage. */
export async function placeOthers(
  map: SourceMap,
  problem: LayoutProblem,
  placer: Placer,
  measurer: Measurer,
  refinement?: RouteRefinement,
  sizingWidthEm?: number,
  deferIncompatibleSketch?: boolean,
) {
  const free = has(problem, stated("free"));
  const args = [map, problem, placer, measurer, refinement] as const;
  if (
    !free &&
    has(
      problem,
      (constraint) =>
        constraint.origin === "stated" &&
        (constraint.kind === "sameRank" ||
          (constraint.kind === "pin" && constraint.strength === "required")),
    )
  )
    return (await import("./rank-request.js")).placeSameRank(...args);
  if (has(problem, stated("pin")))
    return (await import("./place-sketch.js")).placeSketch(
      ...args,
      sizingWidthEm,
      deferIncompatibleSketch,
    );
  if (free)
    return (await import("./place-free.js")).placeFree(
      ...args,
      deferIncompatibleSketch,
    );
  return place(problem, placer);
}
