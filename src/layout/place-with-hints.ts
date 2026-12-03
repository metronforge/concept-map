import type { SourceMap } from "../schema.js";
import type { LayoutProblem } from "./problem.js";
import type { Measurer, Placer } from "./ports.js";
import type { RouteRefinement } from "./inspect-routes.js";
import { place } from "./place.js";
import { isStatedRelation } from "./problem.js";

/** Load only the hint stages needed by this map. Stated relations are placed
 * last, from the drawing the other stages produced. */
export async function placeWithHints(
  map: SourceMap,
  problem: LayoutProblem,
  placer: Placer,
  measurer: Measurer,
  refinement?: RouteRefinement,
  sizingWidthEm?: number,
) {
  if (!problem.constraints.some(isStatedRelation))
    return placeOthers(
      map,
      problem,
      placer,
      measurer,
      refinement,
      sizingWidthEm,
    );
  const outcome = await placeOthers(
    map,
    {
      ...problem,
      // Select conditional rank groups with stated relations in source order.
      // Solve required pins there too, where engine bounds can be released;
      // an earlier stage can otherwise reject feasible required geometry.
      constraints: problem.constraints.filter(
        (c) =>
          !isStatedRelation(c) &&
          !(c.kind === "sameRank" && c.strength === "preferred") &&
          !(c.kind === "pin" && c.strength === "required"),
      ),
    },
    placer,
    measurer,
    refinement,
    sizingWidthEm,
  );
  if (outcome.kind !== "placed") return outcome;
  const { placeRelations } = await import("./place-relations.js");
  return placeRelations(map, problem, outcome, measurer, refinement);
}

async function placeOthers(
  map: SourceMap,
  problem: LayoutProblem,
  placer: Placer,
  measurer: Measurer,
  refinement?: RouteRefinement,
  sizingWidthEm?: number,
) {
  const hints = map.layout?.hints ?? [];
  const sameRank = hints.some((h) => h.kind === "sameRank");
  const requiredPin = hints.some(
    (h) => h.kind === "pin" && h.strength === "required",
  );
  const free = hints.some((h) => h.kind === "free");
  const args = [map, problem, placer, measurer, refinement] as const;
  if ((sameRank || requiredPin) && !free)
    return (await import("./place-same-rank.js")).placeSameRank(...args);
  if (free) return (await import("./place-free.js")).placeFree(...args);
  if (hints.some((hint) => hint.kind === "pin"))
    return (await import("./place-sketch.js")).placeSketch(
      ...args,
      sizingWidthEm,
    );
  return place(problem, placer);
}
