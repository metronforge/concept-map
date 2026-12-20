import type { ResolvedMap, SourceMap } from "../schema.js";
import type { Measurer } from "./ports.js";
import { drawingMeasurer, type RouteRefinement } from "./route-drawings.js";
import { drawingFacts } from "./drawing-facts.js";
import { routingPolicy, screenDrawing, type Policy } from "./screen-drawing.js";
import { refine } from "./stages/refine.js";

export const jointPolicy: Policy = {
  ...routingPolicy,
  kinds: [...routingPolicy.kinds, "ink"],
  viewport: true,
  crossings: true,
  constraint: (c) => !c.holds,
};

/** The fallback remains the reference independently for raw and refined
 * drawings. Refinement moves annotations, never the nodes or the text floor. */
export function safeJointSketch(
  source: SourceMap,
  before: ResolvedMap,
  after: ResolvedMap,
  measurer: Measurer,
  refinement?: RouteRefinement,
): boolean {
  const facts = (map: ResolvedMap) =>
    drawingFacts(source, map, drawingMeasurer(map, measurer, refinement));
  const base = facts(before);
  const candidate = facts(after);
  if (!screenDrawing(candidate, [base], jointPolicy).safe) return false;
  const final = ({ map, measurer, text }: typeof base) =>
    drawingFacts(source, refine(map, measurer, text), measurer, text);
  return (
    !refinement ||
    screenDrawing(final(candidate), [final(base)], jointPolicy).safe
  );
}
