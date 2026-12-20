import type { ResolvedMap, SourceMap } from "../schema.js";
import { finishSketch, type Sketch } from "./finish-sketch.js";
import type { Measurer } from "./ports.js";

/** Finish a natural standalone sketch attempt on the live measurement. */
export async function finishMeasuredSketch(
  source: SourceMap,
  start: Sketch,
  existing: ResolvedMap,
  measurer: Measurer,
  widthEm: number | undefined,
  remeasured: boolean,
) {
  return finishSketch(source, start, existing, measurer, {
    widthEm,
    remeasured,
  });
}
