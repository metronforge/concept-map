import type { SourceMap } from "../schema.js";
import type { LayoutProblem } from "./problem.js";
import type { Measurer, Placer } from "./ports.js";
import type { RouteRefinement } from "./inspect-routes.js";
import { place } from "./place.js";

type Constraint = LayoutProblem["constraints"][number];
const stated = (kind: string, strength?: string) => (c: Constraint) =>
  c.origin === "stated" &&
  c.kind === kind &&
  (strength === undefined || c.strength === strength);
const has = (problem: LayoutProblem, test: (c: Constraint) => boolean) =>
  problem.constraints.some(test);

/** Choose the stage from the constraints it receives. Preferred pins keep
 * the sketch stage; free arrows otherwise take the free stage. */
export async function placeOthers(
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
