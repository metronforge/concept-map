import type { StatedRelation } from "../problem.js";
import type { MixedPlacement } from "../math/state-place.js";
import type { AxisModel, ModelOptions } from "./stated-model.js";
import type { StatedOutcome } from "./stated-types.js";
import { sourceCertificate } from "./stated-proof-source.js";
import { supportOf } from "./stated-support.js";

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
  const replay = input.verifySourceExclusion?.(axis, pure, exact.proof);
  if (replay === false || (input.requireOriginalExclusion && replay !== true))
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
