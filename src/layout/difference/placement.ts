import type { SourceMap } from "../../schema.js";
import { createInvocation, type Invocation } from "../math/invocation.js";
import { expectProof } from "../math/proof-context.js";
import { verify } from "../math/proof.js";
import type { Measurer } from "../ports.js";
import type { LayoutProblem } from "../problem.js";
import {
  differenceLimits,
  noSourceCorrespondence,
  openMeasuredPlacement,
  requireMeasuredPlacement,
  type MeasuredPlacement,
  type PlacementLimits,
} from "../shadow/request.js";
import { keepCandidate, stopped } from "./admission.js";
import { proposeFixedDifference } from "./fixed.js";

export function prepareMeasuredDifference(request: MeasuredPlacement) {
  requireMeasuredPlacement(request, "difference");
  const { compiled, budget, owner, release, rank } = request;
  try {
    const derived = proposeFixedDifference(compiled.scope, budget, owner);
    if (!derived)
      return { kind: "unsupported", reason: "difference-rows" } as const;
    try {
      const proof = verify(
        expectProof(compiled.scope, derived.proposition),
        derived.proof,
        budget,
      );
      if (proof.kind !== "checked") return proof;
      return derived.proposition === "empty"
        ? Object.freeze({
            kind: "excluded" as const,
            claim: proof.claim,
            release,
          })
        : keepCandidate(
            compiled.measurement,
            proof.claim,
            rank,
            budget,
            release,
          );
    } finally {
      derived.release();
    }
  } catch (error) {
    return stopped(error);
  }
}

/** Isolated entry for direct operation tests. Production supplies its already
 * qualified measured request and owns the lifetime across fallback. */
export function prepareDifference(
  source: SourceMap,
  problem: LayoutProblem,
  measurer: Measurer,
  invocation: Invocation = createInvocation().invocation,
  limits: PlacementLimits = differenceLimits,
) {
  let request: MeasuredPlacement | undefined;
  let kept = false;
  try {
    request = openMeasuredPlacement(
      source,
      problem,
      measurer,
      invocation,
      "difference",
      limits,
    );
    const result = prepareMeasuredDifference(request);
    kept = "release" in result;
    return result;
  } catch (error) {
    return error === noSourceCorrespondence
      ? noSourceCorrespondence
      : stopped(error);
  } finally {
    if (!kept) request?.release();
  }
}
