import type { ResolvedMap } from "../schema.js";
import { ResultRejectedError } from "./errors.js";
import { inspectorPolicy } from "./inspect-routes.js";
import { annotationPolicy } from "./drawing-constraints.js";
import { routesWithCrossings, type DrawingFacts } from "./route-facts.js";
import { screenDrawing } from "./screen-drawing.js";
import {
  finalDrawing,
  undoneDecisions,
  type Published,
  type RouteHistory,
} from "./final-drawing.js";

/** Rebuild the engine with the same text, viewport and annotation stages as
 * layout. A responsive retry may have removed unsupported free hints. */
export function checkWinners(
  routes: RouteHistory,
  current: Published,
  selected: ResolvedMap,
  screen: (engine: Published) => (candidate: Published) => boolean,
) {
  const { winners, original, publish } = routes;
  if (!winners.length && selected === current.resolved) return selected;
  const engine = winners.length ? publish(original) : current;
  const resolved = finalDrawing(
    current,
    selected,
    winners,
    engine,
    publish,
    screen(engine),
  );
  if (resolved !== selected && current.resolved.layout)
    resolved.layout = current.resolved.layout;
  return resolved;
}

/** Only the full engine ranked the free arrows. Every later winner keeps
 * that exclusion, so the same required repairs also apply at publication. */
function routeScreen(routes: RouteHistory, engine: Published) {
  const { source, measure, refinement, winners } = routes;
  const policy = inspectorPolicy(source);
  policy.crossingRepairs = () => winners[0][2] ?? [];
  const annotations = annotationPolicy(policy);
  const facts = (map: ResolvedMap, fixed?: DrawingFacts) =>
    routesWithCrossings(source, map, { measureLabel: measure(map) }, fixed);
  const raw = facts(engine.raw);
  const final = refinement && facts(engine.resolved, raw);
  return (candidate: Published) => {
    const after = facts(candidate.raw);
    return (
      screenDrawing(after, [raw], policy).safe &&
      (!final ||
        screenDrawing(facts(candidate.resolved, after), [final], annotations)
          .safe)
    );
  };
}

export function finishDrawing(
  routes: RouteHistory,
  current: Published,
  placer: string,
) {
  const resolved = checkWinners(routes, current, current.resolved, (engine) =>
    routeScreen(routes, engine),
  );
  const repairs = routes.winners[0]?.[2];
  // Required rank exclusion cannot be validated from the arrow's path.
  if (repairs?.length && undoneDecisions.get(resolved)?.includes("free"))
    throw new ResultRejectedError({
      placer,
      constraint: "free",
      message: repairs.join(", ") + " failed the final routing check",
    });
  return { resolved, hints: [] };
}
