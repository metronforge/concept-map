import type { ResolvedMap } from "../schema.js";
import type { Measurer } from "./ports.js";
import type { LayoutBox } from "./types.js";
import type { RouteRefinement } from "./route-drawings.js";
import { measuredNodeText } from "./measured-node-text.js";
import { placeAnnotations } from "./stages/placement.js";
import { refineMeasuredAnnotations } from "./refine-measured-annotations.js";
import { atWidth, drawingSize } from "./width.js";

/** Keep the raw annotations and the ones shown at the final width. Aligned
 * routes reserve their displayed labels in both placement and inspection. */
export function placeMeasuredAnnotations(
  map: ResolvedMap,
  measurer: Measurer,
  refinement?: RouteRefinement,
  displayedLabels?: LayoutBox[],
) {
  const raw = placeAnnotations(
    map,
    undefined,
    measuredNodeText(map, measurer),
    displayedLabels,
    drawingSize(measurer),
  );
  if (!refinement) return { raw, resolved: raw };
  const host = atWidth(refinement.measurer, raw, refinement.widthEm);
  return { raw, resolved: refineMeasuredAnnotations(raw, host) };
}
