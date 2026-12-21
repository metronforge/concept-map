import type { NodeTextMeasurer } from "../occupied-extent.js";
import type { ResolvedMap } from "../../schema.js";
import type { LayoutBox } from "../types.js";
import { placeNumbers } from "./number-placement.js";
import { placeLabels } from "./label-placement.js";

/** Shared placement; fixed IDs use the checker’s label/step/repeat names. */
export function placeAnnotations(
  map: ResolvedMap,
  fixed: ReadonlySet<string> = new Set(),
  measure?: NodeTextMeasurer,
  displayedLabels?: LayoutBox[],
): ResolvedMap {
  return placeLabels(
    placeNumbers(map, fixed, measure, displayedLabels),
    fixed,
    measure,
  );
}
