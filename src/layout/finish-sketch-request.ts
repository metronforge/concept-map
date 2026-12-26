import type { ResolvedMap } from "../schema.js";
import type { Measurer } from "./ports.js";
import type { Published, RouteHistory } from "./final-drawing.js";
import { finishSketch, sketchChoices, type Sketch } from "./finish-sketch.js";
import { jointPolicy } from "./joint-safety.js";
import { jointFacts, scenarioText } from "./drawing-facts.js";
import { annotationPolicy } from "./drawing-constraints.js";
import { preferredHard, requiredPins } from "./inspect-routes.js";
import { sketchScreen } from "./sketch-screen.js";
import { checkWinners, lostPreferredHints } from "./finish-routes.js";

/** Keep the node text scale of the pass that placed the boxes. Only arrow
 * labels use the final canvas width when annotations are refined. */
function finalSketchScreen(routes: RouteHistory, engine: Published) {
  const { source, measurer, measure, refinement } = routes;
  const policyBase = { ...jointPolicy, pinned: requiredPins(source) };
  const create = (policy: typeof policyBase) =>
    sketchScreen(
      engine,
      ({ raw, resolved }) => {
        const text = scenarioText(raw, measurer);
        const facts = (map: ResolvedMap) =>
          jointFacts(source, map, measure(map), text);
        const before = facts(raw);
        return {
          raw: before,
          refined: () => (raw === resolved ? before : facts(resolved)),
          text,
        };
      },
      policy,
      refinement && annotationPolicy(policy),
    );
  const safe = create(policyBase);
  const preferred =
    routes.preferred && create({ ...policyBase, hard: preferredHard(routes) });
  return (candidate: Published) =>
    candidate.preferredBefore && preferred
      ? preferred(engine, candidate, candidate.preferredBefore)
      : safe(engine, candidate);
}

export function finishMeasuredSketch(
  routes: RouteHistory,
  start: Sketch,
  current: Published,
  measurer: Measurer,
  widthEm?: number,
) {
  const selected = finishSketch(
    routes.source,
    start,
    current.resolved,
    measurer,
    {
      widthEm,
      remeasured: !!routes.refinement,
    },
  );
  const resolved = checkWinners(routes, current, selected.resolved, (engine) =>
    finalSketchScreen(routes, engine),
  );
  if (resolved !== selected.resolved)
    sketchChoices.set(resolved, {
      variant: "existing",
      reason: "engine-screen",
    });
  return {
    resolved,
    hints: [
      ...selected.hints,
      ...lostPreferredHints(routes, current, resolved),
    ],
  };
}

// Routing changes a drawing after sketch selection, keeping the chosen placement.
export function keepSketchSelection(
  before: ResolvedMap,
  repaired: ResolvedMap,
) {
  const choice = sketchChoices.get(before);
  if (choice) sketchChoices.set(repaired, choice);
}
