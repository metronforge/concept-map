import type { SourceMap } from "../schema.js";
import type { LayoutGraph, LayoutResult } from "./types.js";
import type { Measurer } from "./ports.js";
import { resolveJointSketch } from "./resolve-joint-sketch.js";
import { jointSafety } from "./joint-safety.js";

/** Materialize the engine once at the same width as a joint proposal. */
export function sketchDrawings(
  source: SourceMap,
  graph: LayoutGraph,
  original: LayoutResult,
  measurer: Measurer,
  widthEm?: number,
) {
  const draw = (result: LayoutResult) =>
    resolveJointSketch(source, graph, result, measurer, widthEm);
  const engine = draw(original);
  const refinement = widthEm === undefined ? undefined : { measurer, widthEm };
  return {
    engine,
    draw,
    safe: jointSafety(source, engine, measurer, refinement),
  };
}

export type SketchDrawings = ReturnType<typeof sketchDrawings>;
