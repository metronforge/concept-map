import type { ResolvedMap } from "../schema.js";
import { finishSketch, sketchChoices, type Sketch } from "./finish-sketch.js";
import { sketchDrawings } from "./sketch-drawings.js";
import { jointPolicy } from "./joint-safety.js";
import {
  finalDrawing,
  publicationPolicy,
  undoneDecisions,
} from "./final-drawing.js";
import type { RouteHistory } from "./route-drawings.js";
import type { Measurer } from "./ports.js";

/** The current engine pass supplies both the joint proposal's fallback
 * and the reference for the actual drawing about to be published. */
export function finishDrawing(
  routes: RouteHistory,
  existing: ResolvedMap,
  measurer: Measurer,
  widthEm: number | undefined,
  start: Sketch,
) {
  const { source, graph, original, winners } = routes;
  const drawings = sketchDrawings(source, graph, original, measurer, widthEm);
  const selected = finishSketch(source, start, existing, measurer, {
    widthEm,
    remeasured: !!routes.refinement,
    drawings,
  });
  const policy = publicationPolicy(source, jointPolicy);
  const resolved = finalDrawing(
    existing,
    selected.resolved,
    winners,
    drawings.engine,
    drawings.draw,
    (map) => drawings.safe(map, drawings.engine, policy),
  );
  const undone = undoneDecisions.get(resolved);
  if (undone)
    sketchChoices.set(resolved, {
      variant: "existing",
      reason: "engine-screen",
      undone,
    });
  return { resolved, hints: selected.hints };
}
