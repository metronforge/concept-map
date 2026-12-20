import type { ResolvedMap, SourceMap } from "../schema.js";
import type { Measurer } from "./ports.js";
import { byDrawing } from "./drawing-cache.js";
import { drawingMeasurer, type RouteRefinement } from "./route-drawings.js";
import { drawingFacts } from "./drawing-facts.js";
import {
  brokenConstraints,
  routingPolicy,
  screenDrawing,
  type Policy,
} from "./screen-drawing.js";
import { constraintRule, drawingDeferred } from "./drawing-constraints.js";
import { refine } from "./stages/refine.js";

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
) {
  const raw = byDrawing((map: ResolvedMap) =>
    drawingFacts(source, map, drawingMeasurer(map, measurer, refinement)),
  );
  const refined = byDrawing((map: ResolvedMap) => {
    const { measurer, text } = raw(map);
    return drawingFacts(source, refine(map, measurer, text), measurer, text);
  });
  return (after: ResolvedMap, incumbent = engine) => {
    const passes = (read: typeof raw) =>
      screenDrawing(read(after), [read(incumbent), read(engine)], jointPolicy)
        .safe;
    const accepted = passes(raw) && (!refinement || passes(refined));
    return {
      accepted,
      repair:
        accepted && brokenConstraints(raw(incumbent), jointPolicy).length > 0,
    };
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
