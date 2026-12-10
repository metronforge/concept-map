import type { StatedRelation } from "../problem.js";
import type { MixedPlacement } from "./mixed-place.js";
import type { AxisModel, ModelOptions } from "./stated-model.js";
import type { CertificateRow, StatedOutcome } from "./stated-types.js";
import { sourceCertificate } from "./stated-proof-source.js";
import { supportOf } from "./stated-support.js";

/** The current original-row transport covers authored premises only.
 * With lanes, structural support can include a legacy spacing assumption. */
function transportable(lanes: boolean, support: readonly CertificateRow[]) {
  return (
    !lanes ||
    support.every(
      ({ origin, strength, tier }) =>
        origin === "authored" &&
        strength === "required" &&
        tier !== "conditional",
    )
  );
}

export function sourceFailure(
  options: ModelOptions,
  accepted: readonly StatedRelation[],
  pure: AxisModel,
  exact: Exclude<MixedPlacement, { status: "feasible" }>,
): Exclude<StatedOutcome, { status: "placed" }> {
  const { axis, input } = options;
  const support = supportOf(pure, exact.proof);
  if (
    input.proposalReorderedLanes &&
    support.some((row) => row.origin === "structural")
  )
    return {
      status: "undecided",
      axis,
      reason: "the engine lane order differs from the source order",
    };
  if (
    exact.status === "contradictory" &&
    transportable(input.lanes.length > 0, support) &&
    input.verifySourceExclusion?.(axis, pure, exact.proof) === false
  )
    return {
      status: "undecided",
      axis,
      reason: "the original source exclusion did not check",
    };
  const paths = [...new Set(support.map((r) => r.path))];
  if (exact.status === "gridContradictory")
    return { status: "grid", axis, paths };
  return {
    status: "contradiction",
    paths,
    certificate: sourceCertificate(input, accepted, axis, support),
  };
}
