import type { StatedRelation } from "../problem.js";
import type { AxisModel } from "./stated-model.js";
import type { MixedPlacement } from "../math/state-place.js";
import type { StatedInput, StatedOutcome } from "./stated-types.js";
import { supportOf } from "./stated-support.js";

/** Extra retries rescue required placement, not previously dropped preferences. */
export function requiredPlacement(
  input: StatedInput,
  accepted: readonly StatedRelation[],
): boolean {
  return [...accepted, ...input.sameRank].every(
    (hint) => hint.strength === "required",
  );
}

/** Explain the failed engine branch without blaming the source rows. */
export function branchFailure(
  model: AxisModel,
  result: Exclude<MixedPlacement, { status: "feasible" }>,
  axis: "x" | "y",
  source: ReadonlyMap<string, number>,
  required: boolean,
): Extract<StatedOutcome, { status: "branch" }> {
  const support = supportOf(model, result.proof);
  const retry = result.status === "contradictory" || required;
  const pairs = support.flatMap(({ id }) => {
    const [kind, u, v] = id.split(":");
    return kind === "separation" ? [[u, v].sort().join("|")] : [];
  });
  return {
    status: "branch",
    axis,
    paths: [...new Set(support.map((r) => r.path))],
    ...(pairs.length ? { pairs: [...new Set(pairs)] } : {}),
    preferenceConflict:
      support.every((r) => r.origin !== "engine") &&
      support.some((r) => r.strength === "preferred"),
    // Rescue required hints from off-grid engine anchors; keep the existing
    // policy for preferences that were dropped without moving their ends.
    ...(retry ? { source } : {}),
  };
}
