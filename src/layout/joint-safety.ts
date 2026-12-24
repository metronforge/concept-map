import type { ResolvedMap, SourceMap } from "../schema.js";
import type { Measurer } from "./ports.js";
import { sketchScreen } from "./sketch-screen.js";
import type { TextAt } from "./sketch-geometry.js";
import { measuredNodeText } from "./measured-node-text.js";
import { boxesOf } from "./occupied-extent.js";
import { drawingMeasurer, type RouteRefinement } from "./route-drawings.js";
import { jointFacts } from "./drawing-facts.js";
import { routingPolicy, type Policy } from "./screen-drawing.js";
import { constraintRule, drawingDeferred } from "./drawing-constraints.js";
import { refineLayout } from "./stages/refine.js";

export const jointPolicy: Policy = {
  ...routingPolicy,
  kinds: [...routingPolicy.kinds, "ink"],
  viewport: true,
  crossings: true,
  constraint: constraintRule(drawingDeferred),
};

/** One cache per measured pass. Refinement moves annotations, never the
 * nodes or the text floor. Both references use the same measurements. */
export function jointSafety(
  source: SourceMap,
  engine: ResolvedMap,
  measurer: Measurer,
  refinement?: RouteRefinement,
  textAt?: TextAt,
) {
  const safe = sketchScreen(
    engine,
    (map) => {
      const host = drawingMeasurer(map, measurer, refinement);
      const raw = jointFacts(source, map, host);
      return {
        raw,
        // The refinement host sizes annotations. Placement fixes the text
        // scale shared by all boxes and lines in this pass.
        text: refinement
          ? (textAt?.(boxesOf(map)) ?? measuredNodeText(map, measurer))
          : raw.text,
        refined: () =>
          jointFacts(source, refineLayout(map, host, raw.text), host, raw.text),
      };
    },
    jointPolicy,
    refinement && jointPolicy,
  );
  return (after: ResolvedMap, incumbent = engine) => {
    const accepted = safe(incumbent, after);
    return { accepted, repair: accepted && !safe.feasible(incumbent) };
  };
}

export function safeJointSketch(
  source: SourceMap,
  before: ResolvedMap,
  after: ResolvedMap,
  measurer: Measurer,
  refinement?: RouteRefinement,
  incumbent = before,
): boolean {
  return jointSafety(source, before, measurer, refinement)(after, incumbent)
    .accepted;
}
