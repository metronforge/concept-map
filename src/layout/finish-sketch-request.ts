import type { ResolvedMap } from "../schema.js";
import type { Measurer } from "./ports.js";
import type { Published, RouteHistory } from "./final-drawing.js";
import { finishSketch, sketchChoices, type Sketch } from "./finish-sketch.js";
import { jointPolicy } from "./joint-safety.js";
import { jointFacts, scenarioText } from "./drawing-facts.js";
import { annotationPolicy } from "./drawing-constraints.js";
import { requiredPins } from "./inspect-routes.js";
import { sketchScreen } from "./sketch-screen.js";
import { checkWinners } from "./finish-routes.js";

/** Keep the node text scale of the pass that placed the boxes. Only arrow
 * labels use the final canvas width when annotations are refined. */
function finalSketchScreen(routes: RouteHistory, engine: Published) {
  const { source, measurer, measure, refinement } = routes;
  const policy = { ...jointPolicy, pinned: requiredPins(source) };
  const safe = sketchScreen(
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
  return (candidate: Published) => safe(engine, candidate);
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
  return { resolved, hints: selected.hints };
}
