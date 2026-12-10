import type { SourceMap } from "../schema.js";
import { createInvocation } from "./math/invocation.js";
import { fontTableMeasurer, measureLabel } from "./measure.js";
import type { Measurer } from "./ports.js";
import type { LayoutProblem } from "./problem.js";
import { takeObservedMeasurement } from "./shadow/observed-measurement.js";
import {
  openMeasuredPlacement,
  type MeasuredPlacement,
  type PlacementProfile,
} from "./shadow/request.js";
import { measurementWidth } from "./width-identity.js";

function trustedBuiltin(measurer: Measurer, profile: PlacementProfile) {
  return (
    fontTableMeasurer.measure === measureLabel &&
    (measurer === fontTableMeasurer ||
      (profile === "stated" && measurementWidth(measurer) !== undefined))
  );
}

/** Freeze approved facts before the engine can return a different geometry.
 * Unsupported source capabilities continue through the established path. */
export function openStatedRequest(
  source: SourceMap,
  problem: LayoutProblem,
  measurer: Measurer,
  profile: PlacementProfile = "stated",
): MeasuredPlacement | undefined {
  const observed =
    profile === "stated"
      ? takeObservedMeasurement(source, problem, measurer)
      : undefined;
  if (!observed && !trustedBuiltin(measurer, profile)) return undefined;
  try {
    return openMeasuredPlacement(
      source,
      problem,
      measurer,
      observed?.budget.invocation ?? createInvocation().invocation,
      profile,
      undefined,
      observed,
    );
  } catch {
    // The established stage owns public fallback and diagnostics.
  }
  return undefined;
}
