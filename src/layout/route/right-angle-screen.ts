import type { ResolvedMap, SourceMap } from "../../schema.js";
import type { LabelMeasurer } from "../measurement.js";
import { TEXT } from "../node-attachments.js";
import type { Measurer } from "../ports.js";
import { checkThresholds } from "../stages/contact-inputs.js";
import type { LayoutReport } from "../stages/quality.js";
import { drawingSize } from "../width.js";
import { routeLineScores } from "./shared-lines.js";

/** Use the same display scale for the ordinary drawing and every trial. */
export async function rightAngleScreen(
  source: SourceMap,
  ordinary: ResolvedMap,
  measure: Measurer,
) {
  const textSize = drawingSize(measure);
  const measureLabel: LabelMeasurer = (text, style) =>
    measure.measure(text, {
      ...style,
      fontSize: (style.fontSize / textSize) * TEXT,
    });
  const options = { textSize, measureLabel };
  const { tolerance } = checkThresholds(options);
  const { check } = await import("../stages/report.js");
  const before = check(source, ordinary, options);
  const hard = comparableHard(ordinary, before, tolerance);
  return (candidate: ResolvedMap) => {
    const after = check(source, candidate, options);
    return (
      after.crossings.count <= before.crossings.count &&
      after.hard <= before.hard &&
      after.constraints.every(
        ({ strength, holds }) => strength !== "required" || holds !== false,
      ) &&
      comparableHard(candidate, after, tolerance) <= hard
    );
  };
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
