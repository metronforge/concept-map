import type { ResolvedMap, SourceMap } from "../../schema.js";
import type { LabelMeasurer } from "../measurement.js";
import { TEXT } from "../node-attachments.js";
import type { Measurer } from "../ports.js";
import { checkThresholds } from "../stages/contact-inputs.js";
import { crossingPairs } from "../stages/contacts.js";
import { drawnLines } from "../stages/drawn.js";
import type { LayoutReport } from "../stages/quality.js";
import { drawingSize } from "../width.js";
import { routeLineScores } from "./shared-lines.js";

/** Use the same display scale for the ordinary drawing and every trial. */
export async function rightAngleScreen(
  source: SourceMap,
  ordinary: ResolvedMap,
  measure: Measurer,
) {
  const options = displayOptions(measure);
  const { tolerance } = checkThresholds(options);
  const { check } = await import("../stages/report.js");
  const before = check(source, ordinary, options);
  const hard = comparableHard(ordinary, before, tolerance);
  const accepts = (candidate: ResolvedMap, display = measure) => {
    const current = displayOptions(display);
    const after = check(source, candidate, current);
    return (
      after.crossings.count <= before.crossings.count &&
      after.hard <= before.hard &&
      after.constraints.every(
        ({ strength, holds }, i) =>
          holds !== false ||
          (strength !== "required" && before.constraints[i]?.holds !== true),
      ) &&
      comparableHard(candidate, after, checkThresholds(current).tolerance) <=
        hard
    );
  };
  // Crossings need no labels, so most proposals are refused without them.
  const crosses = (paths: ResolvedMap) =>
    crossingPairs(drawnLines(paths)).count > before.crossings.count;
  return Object.assign(accepts, { crosses });
}

function displayOptions(measure: Measurer) {
  const textSize = drawingSize(measure);
  const measureLabel: LabelMeasurer = (text, style) =>
    measure.measure(text, {
      ...style,
      fontSize: (style.fontSize / textSize) * TEXT,
    });
  return { textSize, measureLabel };
}

function comparableHard(
  drawing: ResolvedMap,
  report: LayoutReport,
  tolerance: number,
) {
  const existing = new Set(report.lines.shared.map(({ a, b }) => pair(a, b)));
  const extra = routeLineScores(drawing.edges).shared.filter(
    ({ a, b, length }) => length > tolerance && !existing.has(pair(a, b)),
  );
  return report.hard + extra.length;
}

function pair(a: string, b: string) {
  return JSON.stringify(a < b ? [a, b] : [b, a]);
}
