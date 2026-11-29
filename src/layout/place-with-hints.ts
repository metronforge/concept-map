import type { SourceMap } from "../schema.js";
import type { LayoutProblem } from "./problem.js";
import type { Measurer, Placer } from "./ports.js";
import type { RouteRefinement } from "./inspect-routes.js";
import { place } from "./place.js";

/** Load only the hint stage needed by this map. */
export async function placeWithHints(
  map: SourceMap,
  problem: LayoutProblem,
  placer: Placer,
  measurer: Measurer,
  refinement?: RouteRefinement,
) {
  const hints = map.layout?.hints ?? [];
  const sameRank = hints.some((h) => h.kind === "sameRank");
  const requiredPin = hints.some(
    (h) => h.kind === "pin" && h.strength === "required",
  );
  const free = hints.some((h) => h.kind === "free");
  const preferredSketch = hints.some(
    (h) => h.kind === "pin" && h.strength !== "required",
  );
  const args = [map, problem, placer, measurer, refinement] as const;
  if ((sameRank || requiredPin) && !free)
    return (await import("./place-same-rank.js")).placeSameRank(...args);
  if (free) return (await import("./place-free.js")).placeFree(...args);
  if (preferredSketch && (placer.name === "elk" || placer.name === "dagre"))
    return (await import("./place-sketch.js")).placeSketch(...args);
  return place(problem, placer);
}
