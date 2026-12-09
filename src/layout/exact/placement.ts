import type { SourceMap } from "../../schema.js";
import { keepCandidate, stopped } from "../difference/admission.js";
import { createInvocation, type Invocation } from "../math/invocation.js";
import type { RouteRefinement } from "../inspect-routes.js";
import type { Measurer } from "../ports.js";
import type { LayoutProblem } from "../problem.js";
import {
  noSourceCorrespondence,
  openMeasuredPlacement,
  requireMeasuredPlacement,
  singletonLimits,
  type MeasuredPlacement,
  type PlacementLimits,
} from "../shadow/request.js";
import { exactSlice } from "./envelope.js";
import { checkSingleton } from "./singleton.js";

export function prepareMeasuredExact(request: MeasuredPlacement) {
  requireMeasuredPlacement(request, "singleton");
  const { compiled, budget, release, slice, rank } = request;
  try {
    const proof = checkSingleton(compiled.scope, budget);
    if (proof.kind === "off-grid") return { ...proof, release } as const;
    if (proof.kind !== "checked") return proof;
    return {
      ...keepCandidate(
        compiled.measurement,
        proof.claim,
        rank,
        budget,
        release,
      ),
      claim: proof.claim,
      slice,
    };
  } catch (error) {
    return stopped(error);
  }
}

export function prepareExact(
  source: SourceMap,
  problem: LayoutProblem,
  measurer: Measurer,
  refinement?: RouteRefinement,
  invocation: Invocation = createInvocation().invocation,
  budgetLimits: PlacementLimits = singletonLimits,
) {
  const slice = exactSlice(source, problem, measurer, refinement);
  if (!slice)
    return { kind: "unsupported", reason: "source-envelope" } as const;
  let request: MeasuredPlacement | undefined;
  let kept = false;
  try {
    request = openMeasuredPlacement(
      source,
      problem,
      measurer,
      invocation,
      "singleton",
      budgetLimits,
    );
    const result = prepareMeasuredExact(request);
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
