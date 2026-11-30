import type { SourceMap } from "../schema.js";
import type { Measurer } from "./ports.js";
import type { LayoutGraph, LayoutResult } from "./types.js";
import { measured } from "./measured.js";
import { resolveMeasured } from "./resolve-measured.js";
import { placeAnnotations } from "./stages/placement.js";
import { atWidth, needsWidthPass } from "./width.js";

/** Reserve narrow label boxes before converting centres to baselines and
 * placing raw annotations. Node boxes and routes retain their relative geometry.
 * Reservation uses the initial width once; callers must still refine at the final
 * width and check raw and refined drawings before accepting the placement. */
export function resolveJointSketch(
  source: SourceMap,
  graph: LayoutGraph,
  result: LayoutResult,
  measurer: Measurer,
  widthEm?: number,
) {
  const resolved = resolveMeasured(source, graph, result, measurer);
  if (!needsWidthPass(resolved, widthEm)) return placeAnnotations(resolved);
  const enlarged = atWidth(measurer, resolved, widthEm);
  const reserved = {
    ...graph,
    edges: graph.edges.map((edge) => ({
      ...edge,
      ...(edge.label
        ? {
            label: {
              text: edge.label.text,
              ...measured(enlarged.measure, source.edges[edge.id].label!, {
                fontSize: 10.5,
                mono: true,
                edge: edge.id,
              }),
            },
          }
        : {}),
    })),
  };
  return placeAnnotations(resolveMeasured(source, reserved, result, enlarged));
}
