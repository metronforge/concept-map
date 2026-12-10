import { affineFeasibility } from "./math/affine-feasibility.js";
import {
  reduceAffine,
  type WeightedOccurrence,
} from "./math/affine-reduction.js";
import type { Budget } from "./math/budget.js";
import { expectProof } from "./math/proof-context.js";
import { verify } from "./math/proof.js";
import type { Scope } from "./math/scope.js";

const lanePrefix = /^(?:declared-lane-order):[xy]:lane-separation:/;

function sourcePaths({ occurrence }: WeightedOccurrence): string[] {
  const lane = lanePrefix.exec(occurrence.origin);
  if (lane) {
    const ids = JSON.parse(occurrence.origin.slice(lane[0].length)) as string[];
    return ids.map((id) => `lanes.${id}`);
  }
  return [occurrence.origin.split(":")[0]!];
}

function replay(
  scope: Scope,
  budget: Budget,
  candidate: {
    readonly terms: readonly WeightedOccurrence[];
    readonly release: () => void;
  },
) {
  try {
    const result = verify(
      expectProof(scope, "empty"),
      { scope, rule: "linear", terms: candidate.terms },
      budget,
    );
    if (result.kind !== "checked") return undefined;
    try {
      return [...new Set(candidate.terms.flatMap(sourcePaths))];
    } finally {
      result.claim.release();
    }
  } finally {
    candidate.release();
  }
}

/** A contradictory graph is only a proposal failure. Ask the existing
 * affine producer for evidence on the issued mandatory scope and replay it. */
export function proveRankExclusion(scope: Scope, budget: Budget) {
  const reduced = reduceAffine(scope, budget);
  if (reduced.kind === "linear-candidate")
    return replay(scope, budget, reduced);
  if (reduced.kind !== "view") return undefined;
  try {
    const candidate = affineFeasibility(reduced.view);
    if (candidate.kind === "linear-candidate")
      return replay(scope, budget, candidate);
    if (candidate.kind === "point-candidate") candidate.release();
    return undefined;
  } finally {
    reduced.view.release();
  }
}

/** Preserve a candidate-local conflict when original selection exclusion does not check. */
export function rankExclusion(
  scope: Scope,
  budget: Budget,
  cycle: readonly { id: string }[],
) {
  const conflicts = proveRankExclusion(scope, budget);
  return conflicts
    ? { status: "selection-excluded" as const, conflicts }
    : {
        status: "candidate-refused" as const,
        conflicts: cycle.map(({ id }) => id),
      };
}
