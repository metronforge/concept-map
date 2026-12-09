import type { AffineWitness } from "../math/affine-feasibility.js";
import { affineMinimum } from "../math/affine-objective.js";
import type { Budget } from "../math/budget.js";
import { expectAffineMinimum } from "../math/objective-context.js";
import {
  verifyObjectiveAttainment,
  verifyObjectiveLower,
  verifyObjectivePoint,
} from "../math/objective-verifier.js";
import type { Scope } from "../math/scope.js";
import { admit, interruption } from "../shadow/work.js";

const verification = {
  storage: 1400,
  counters: {
    work: 8000,
    arithmetic: 1800,
    proofSteps: 120,
    booleanNodes: 120,
    admissionSteps: 25,
    allocatedSlots: 1800,
  },
};

/** Audit a nonzero coordinate criterion on the rational singleton. This
 * certifies an attainment but is never used to choose or replace a point. */
export function auditCoordinate(
  rational: Scope,
  incumbent: AffineWitness,
  axis: string,
  budget: Budget,
  allowance = verification,
) {
  try {
    const expected = coordinateCriterion(rational, axis);
    if (!expected) return { kind: "unsupported" } as const;
    const verifyBudget = admit(() => budget.reserve(allowance));
    // A surviving receipt remains owned by the child until attempt release.
    let retain = false;
    try {
      const result = affineMinimum(incumbent, expected).outcome;
      if (result.kind !== "minimum-candidate") return result;
      try {
        const outcome = verifyStage(expected, result, verifyBudget);
        retain =
          outcome.primal.membership?.kind === "checked" ||
          outcome.primal.score.kind === "checked";
        return outcome;
      } finally {
        result.release();
      }
    } finally {
      if (!retain) verifyBudget.finish();
    }
  } catch (error) {
    return interruption(error);
  }
}

function coordinateCriterion(rational: Scope, axis: string) {
  const coordinates = rational.model.space.coordinates;
  const index = coordinates.findIndex(({ id }) => id === axis);
  if (index < 0) return undefined;
  return expectAffineMinimum(rational, {
    policy: "singleton-qualification",
    stage: "leading-edge",
    unit: coordinates[index]!.unit,
    coefficients: coordinates.map((_, i) => ({
      numerator: i === index ? 1n : 0n,
      denominator: 1n,
    })),
    offset: { numerator: 0n, denominator: 1n },
  });
}

function verifyStage(
  expected: ReturnType<typeof expectAffineMinimum>,
  result: Extract<
    ReturnType<typeof affineMinimum>["outcome"],
    { kind: "minimum-candidate" }
  >,
  verifyBudget: Budget,
) {
  const primal = verifyObjectivePoint(expected, result, verifyBudget);
  if (primal.score.kind !== "checked")
    return { kind: "incomplete", primal } as const;
  const lower = verifyObjectiveLower(expected, result, verifyBudget);
  if (lower.kind !== "checked")
    return { kind: "incomplete", primal, lower } as const;
  const attained = verifyObjectiveAttainment(
    expected,
    primal.score.claim,
    lower.claim,
    verifyBudget,
  );
  return { ...attained, primal, lower };
}
