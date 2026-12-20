import type { SourceMap } from "../schema.js";
import type { LayoutGraph, LayoutResult } from "./types.js";
import type { Measurer } from "./ports.js";
import { routeDrawings, type RouteRefinement } from "./route-drawings.js";
import { inspectorPolicy } from "./inspect-routes.js";
import { checkConstraints } from "./stages/constraints.js";
import { crossingPairs } from "./stages/contacts.js";
import { screenDrawing } from "./screen-drawing.js";
import type { DrawingFacts } from "./route-facts.js";

function withCrossings(facts: DrawingFacts) {
  return { ...facts, crossings: crossingPairs(facts.input.shapes).count };
}

/** Keep the inspector's pinned-box exemption. A preferred sketch also checks
 * every required rule on the raw drawing and crossings on both drawings. */
export function safeSketch(
  source: SourceMap,
  graph: LayoutGraph,
  original: LayoutResult,
  candidate: LayoutResult,
  measurer: Measurer,
  refinement?: RouteRefinement,
): boolean {
  const draw = routeDrawings(
    source,
    graph,
    measurer,
    refinement,
    checkConstraints,
  );
  const before = draw(original);
  const after = draw(candidate);
  const policy = { ...inspectorPolicy(source), crossings: true };
  const raw = screenDrawing(
    withCrossings(after.raw),
    [withCrossings(before.raw)],
    {
      ...policy,
      constraint: (c) => !c.holds,
    },
  );
  return (
    raw.safe &&
    (!refinement ||
      screenDrawing(
        withCrossings(after.refined()),
        [withCrossings(before.refined())],
        { ...policy, constraint: undefined },
      ).safe)
  );
}
