import type { SourceMap } from "../schema.js";
import type { LayoutProblem } from "./problem.js";
import type { Measurer, Placer } from "./ports.js";
import type { RouteRefinement } from "./inspect-routes.js";
import { place, supportedBy } from "./place.js";
import { isStatedRelation } from "./problem.js";

type Constraint = LayoutProblem["constraints"][number];
const stated = (kind: string, strength?: string) => (c: Constraint) =>
  c.origin === "stated" &&
  c.kind === kind &&
  (strength === undefined || c.strength === strength);
const has = (problem: LayoutProblem, test: (c: Constraint) => boolean) =>
  problem.constraints.some(test);

/** One stage handles a map whose hints all belong to it; mixed maps are
 * composed: an engine, free or sketch stage first, then the relation stage
 * with stated relations, same-rank groups and required pins. */
function composed(problem: LayoutProblem): boolean {
  const requiredPin = has(problem, stated("pin", "required"));
  const preferredPin = has(problem, stated("pin", "preferred"));
  const free = has(problem, stated("free"));
  const sameRank = has(problem, stated("sameRank"));
  return (
    has(problem, isStatedRelation) ||
    (requiredPin && (free || preferredPin)) ||
    (preferredPin && (sameRank || free))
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
  const outcome = await placeComposed(
    map,
    kept,
    placer,
    measurer,
    refinement,
    sizingWidthEm,
  );
  return dropped.length && outcome.kind === "placed"
    ? { ...outcome, unsupported: [...outcome.unsupported, ...dropped] }
    : outcome;
}

/** Load only the hint stages needed by this map. Stated relations, same-rank
 * groups and required pins of a mixed map are placed last, from the drawing
 * the first stage produced. */
async function placeComposed(
  map: SourceMap,
  problem: LayoutProblem,
  placer: Placer,
  measurer: Measurer,
  refinement?: RouteRefinement,
  sizingWidthEm?: number,
) {
  if (!composed(problem))
    return placeOthers(
      map,
      problem,
      placer,
      measurer,
      refinement,
      sizingWidthEm,
    );
  const base: LayoutProblem = {
    ...problem,
    constraints: problem.constraints.filter(
      (c) =>
        !isStatedRelation(c) &&
        !stated("sameRank")(c) &&
        !stated("pin", "required")(c),
    ),
  };
  const outcome = await placeOthers(
    map,
    base,
    placer,
    measurer,
    refinement,
    sizingWidthEm,
  );
  if (outcome.kind !== "placed") return outcome;
  const { placeRelations } = await import("./place-relations.js");
  return placeRelations(map, problem, outcome, measurer, refinement);
}

/** Choose the stage from the constraints it receives. Preferred pins keep
 * the sketch stage; free arrows otherwise take the free stage. */
async function placeOthers(
  map: SourceMap,
  problem: LayoutProblem,
  placer: Placer,
  measurer: Measurer,
  refinement?: RouteRefinement,
  sizingWidthEm?: number,
) {
  const sameRank = has(problem, stated("sameRank"));
  const requiredPin = has(problem, stated("pin", "required"));
  const pins = has(problem, stated("pin"));
  const free = has(problem, stated("free"));
  const args = [map, problem, placer, measurer, refinement] as const;
  if ((sameRank || requiredPin) && !free)
    return (await import("./place-same-rank.js")).placeSameRank(...args);
  if (pins)
    return (await import("./place-sketch.js")).placeSketch(
      ...args,
      sizingWidthEm,
    );
  if (free) return (await import("./place-free.js")).placeFree(...args);
  return place(problem, placer);
}
