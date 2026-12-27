import type { ResolvedMap } from "../schema.js";
import { ResultRejectedError } from "./errors.js";
import {
  hardDrawingReport,
  inspectorPolicy,
  preferredHard,
} from "./inspect-routes.js";
import { annotationPolicy } from "./drawing-constraints.js";
import { routesWithCrossings, type DrawingFacts } from "./route-facts.js";
import {
  addedCrossings,
  distinctHintDefects,
  newHardDefects,
} from "./hint-defects.js";
import { checkConstraints } from "./stages/constraints.js";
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
  const hard = routes.preferred && preferredHard(routes);
  const facts = (map: ResolvedMap, fixed?: DrawingFacts) =>
    routesWithCrossings(source, map, { measureLabel: measure(map) }, fixed);
  const raw = facts(engine.raw);
  const final = refinement && facts(engine.resolved, raw);
  return (candidate: Published) => {
    const after = facts(candidate.raw);
    const prior = candidate.preferredBefore;
    const ranked = prior && {
      ...policy,
      hard,
      hardReference: facts(prior.raw),
    };
    return (
      screenDrawing(after, [raw], ranked || policy).safe &&
      (!final ||
        screenDrawing(
          facts(candidate.resolved, after),
          [final],
          prior
            ? { ...annotations, hard, hardReference: facts(prior.resolved) }
            : annotations,
        ).safe)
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
  return {
    resolved,
    hints: lostPreferredHints(routes, current, resolved),
  };
}

export function lostPreferredHints(
  routes: RouteHistory,
  current: Published,
  resolved: ResolvedMap,
) {
  const prior = current.preferredBefore;
  if (!prior || !routes.preferred || current.resolved === resolved) return [];
  const missed = new Set(
    checkConstraints(routes.source, resolved)
      .filter(({ holds }) => holds === false)
      .flatMap((verdict) => ("path" in verdict ? [verdict.path] : [])),
  );
  const after = hardDrawingReport(routes, current.resolved);
  const before = hardDrawingReport(routes, prior.resolved);
  const message =
    after.hard > before.hard
      ? "it would add hard defects"
      : "the proposed drawing failed the final routing check";
  const defects =
    routes.reportHintDefects && missed.size
      ? finalRefusalDefects(routes, current, prior, before, after)
      : [];
  return routes.preferred.hints
    .filter(({ path }) => missed.has(path))
    .map((hint) => ({
      ...hint,
      reason: "unsupported" as const,
      message,
      ...(defects.length && { defects }),
    }));
}

function finalRefusalDefects(
  routes: RouteHistory,
  current: Published,
  prior: Published,
  before: ReturnType<typeof hardDrawingReport>,
  after: ReturnType<typeof hardDrawingReport>,
) {
  const facts = (map: ResolvedMap) =>
    routesWithCrossings(routes.source, map, {
      measureLabel: routes.measure(map),
    });
  const raw =
    current.raw === current.resolved
      ? []
      : newHardDefects(
          hardDrawingReport(routes, prior.raw),
          hardDrawingReport(routes, current.raw),
        );
  return distinctHintDefects(
    newHardDefects(before, after),
    raw,
    addedCrossings(facts(current.resolved), [facts(prior.resolved)]),
  );
}
