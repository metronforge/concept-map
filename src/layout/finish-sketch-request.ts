import type { ResolvedMap, SourceMap } from "../schema.js";
import { finishSketch, type Sketch } from "./finish-sketch.js";
import type { Measurer } from "./ports.js";

/** Own the live measurement only for a natural standalone sketch attempt. */
export async function finishMeasuredSketch(
  source: SourceMap,
  start: Sketch,
  existing: ResolvedMap,
  measurer: Measurer,
  widthEm: number | undefined,
  remeasured: boolean,
) {
  const authority =
    remeasured || start.preserveAttachments
      ? undefined
      : (await import("./stated-source-authority.js")).prepareStatedSource(
          source,
          start.problem,
          measurer,
        );
  try {
    const bind =
      authority &&
      (
        await import("./relations/check-sketch-minimum.js")
      ).prepareSketchMinimum.bind(undefined, authority, start.problem, {
        start: start.original,
      });
    return finishSketch(source, start, existing, measurer, {
      widthEm,
      remeasured,
      bind,
    });
  } finally {
    authority?.release();
  }
}
