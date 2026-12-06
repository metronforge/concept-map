import type { ResolvedMap, SourceMap } from "../schema.js";
import type { Measurer } from "./ports.js";
import type { RouteRefinement } from "./inspect-routes.js";
import { newRoutingDefects } from "./routing-defects.js";
import { check } from "./stages/report.js";
import { refine } from "./stages/refine.js";
import { atWidth } from "./width.js";
import { measuredNodeText } from "./measured-node-text.js";
import { drawn, TEXT } from "./stages/drawn.js";
import { viewportDefects } from "./stages/viewport-check.js";

/** Check the actual reserved joint drawings against the engine fallback.
 * Both raw and final refined drawings must preserve individual hard contacts,
 * crossing counts and required constraints. Measurements are independent of
 * saved metadata and use each drawing's own final width. */
export function safeJointSketch(
  source: SourceMap,
  before: ResolvedMap,
  after: ResolvedMap,
  measurer: Measurer,
  refinement?: RouteRefinement,
): boolean {
  const measuredAt = (map: ResolvedMap) =>
    refinement
      ? atWidth(refinement.measurer, map, refinement.widthEm)
      : measurer;
  const beforeMeasure = measuredAt(before);
  const afterMeasure = measuredAt(after);
  const safe = (base: ResolvedMap, candidate: ResolvedMap) =>
    safeDrawing(source, base, candidate, beforeMeasure, afterMeasure);
  return (
    safe(before, after) &&
    (!refinement ||
      safe(
        refine(before, beforeMeasure, measuredNodeText(before, beforeMeasure)),
        refine(after, afterMeasure, measuredNodeText(after, afterMeasure)),
      ))
  );
}

function safeDrawing(
  source: SourceMap,
  before: ResolvedMap,
  after: ResolvedMap,
  beforeMeasure: Measurer,
  afterMeasure: Measurer,
): boolean {
  const beforeOptions = { measureLabel: beforeMeasure };
  const afterOptions = { measureLabel: afterMeasure };
  const report = check(source, after, afterOptions);
  const clipped = new Set(clippedNodeText(before, beforeMeasure));
  return (
    clippedNodeText(after, afterMeasure).every((id) => clipped.has(id)) &&
    !report.constraints.some((c) => c.strength === "required" && !c.holds) &&
    report.crossings.count <=
      check(source, before, beforeOptions).crossings.count &&
    !newRoutingDefects(source, before, after, beforeOptions, afterOptions)
      .length
  );
}

/** Compare occupied scenario ink without changing the public hard report. */
function clippedNodeText(map: ResolvedMap, measurer: Measurer) {
  return viewportDefects(
    map,
    drawn(map, map, TEXT, measurer.measure.bind(measurer)),
    TEXT,
    measuredNodeText(map, measurer),
  ).filter((id) => id.startsWith("node-text:"));
}
