import type { ResolvedMap } from "../schema.js";
import type { Measurer } from "./ports.js";
import { nodeTextBounds } from "./node-text-variants.js";
import { estimateNodeText } from "./stages/estimate-node-text.js";
import { placeAnnotations } from "./stages/placement.js";

/** Automatic placement uses the host's node ink as well as its arrow sizes. */
export function placeMeasuredAnnotations(map: ResolvedMap, measurer: Measurer) {
  const measure = measurer.measure.bind(measurer);
  return placeAnnotations(
    map,
    undefined,
    nodeTextBounds(map, (variant) =>
      estimateNodeText(map, variant, 10.5, measure),
    ),
  );
}
