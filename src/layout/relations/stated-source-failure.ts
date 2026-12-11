import type { StatedRelation } from "../problem.js";
import type { MixedPlacement } from "../math/state-place.js";
import type { AxisModel, ModelOptions } from "./stated-model.js";
import type { StatedOutcome } from "./stated-types.js";
import { sourceCertificate } from "./stated-proof-source.js";
import { supportOf } from "./stated-support.js";

/** ADR 0034: a contradiction belongs to the map only when the source rows
 * alone contradict each other in the placement state. */
function sourceExcluded(
  { axis, input }: ModelOptions,
  accepted: readonly StatedRelation[],
  pure: AxisModel,
  exact: Exclude<MixedPlacement, { status: "feasible" }>,
): boolean | undefined {
  const preferred = accepted
    .filter(({ strength }) => strength === "preferred")
    .map(({ path }) => path);
  return exact.status === "contradictory" && input.sourceExclusion
    ? input.sourceExclusion(preferred) !== undefined
    : input.verifySourceExclusion?.(axis, pure, exact.proof);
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
  const excluded = sourceExcluded(options, accepted, pure, exact);
  if (excluded === false || (input.requireOriginalExclusion && !excluded))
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
