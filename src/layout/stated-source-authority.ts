import { borrowStatedSource } from "./relations/stated-projection.js";
import { measurementWidth } from "./width-identity.js";
import type { SourceMap } from "../schema.js";
import { compatibleDeclaredLanes } from "./difference/lane-compatibility.js";
import type { Scope } from "./math/scope.js";
import type { Budget } from "./math/budget.js";
import { createInvocation } from "./math/invocation.js";
import { expectProof } from "./math/proof-context.js";
import { verify } from "./math/proof.js";
import { fontTableMeasurer, measureLabel } from "./measure.js";
import type { Measurer } from "./ports.js";
import type { LayoutProblem } from "./problem.js";
import { conditionalAxis } from "./relations/stated-conditional.js";
import { acceptWinning } from "./relations/stated-winning.js";
import { verifySourceExclusion } from "./relations/stated-source-exclusion.js";
import { exactTicks } from "./relations/space.js";
import type { CompiledSource } from "./shadow/compile.js";
import {
  openMeasuredPlacement,
  type MeasuredPlacement,
  type PlacementProfile,
} from "./shadow/request.js";
import { selectionOwner } from "./shadow/selection.js";
import { compatibleProposal } from "./difference/compatibility.js";
import { sourceOfMeasurement } from "./shadow/snapshot.js";
import { admit } from "./shadow/work.js";
import type { LayoutResult } from "./types.js";
import type { StatedSourceAuthority } from "./stated-authority-types.js";
export type { StatedSourceAuthority } from "./stated-authority-types.js";

function sourceDimensionsMatch(
  compiled: CompiledSource,
  boxes: LayoutResult["nodes"],
): boolean {
  return (
    Object.keys(boxes).length === compiled.measurement.nodes.length &&
    compiled.measurement.nodes.every(({ id, attachment }) => {
      const box = boxes[id];
      return (
        box !== undefined &&
        box[2] === attachment[0] &&
        box[3] === attachment[1] &&
        exactTicks(box[2]) !== undefined &&
        exactTicks(box[3]) !== undefined
      );
    })
  );
}

function compatibleLanes(
  compiled: CompiledSource,
  budget: Budget,
  proposal: LayoutResult,
  rank: 0 | 1,
) {
  const source = sourceOfMeasurement(compiled.measurement);
  admit(() =>
    budget.charge({
      work:
        Object.keys(source.lanes).length + compiled.measurement.nodes.length,
    }),
  );
  return (
    compatibleDeclaredLanes(source, proposal, rank) &&
    compatibleProposal(proposal.nodes, proposal, rank)
  );
}

function admitUnchanged(
  compiled: CompiledSource,
  budget: Budget,
  proposal: LayoutResult,
  rank: 0 | 1,
): boolean {
  if (
    compiled.preferred.length ||
    compiled.applications.length ||
    !sourceDimensionsMatch(compiled, proposal.nodes)
  )
    return false;
  const { length } = compiled.measurement.nodes;
  admit(() => budget.charge({ work: 2 * length ** 2 }));
  if (!compatibleLanes(compiled, budget, proposal, rank)) return false;
  const receipt = proveMembership(compiled, budget, proposal.nodes);
  receipt?.release();
  return receipt !== undefined;
}

function proveMembership(
  compiled: CompiledSource,
  budget: Budget,
  boxes: LayoutResult["nodes"],
  scope = compiled.scope,
) {
  if (scope.model !== compiled.model || scope.domain !== compiled.scope.domain)
    return;
  if (!sourceDimensionsMatch(compiled, boxes)) return;
  const nodes = compiled.measurement.nodes;
  admit(() => budget.charge({ work: 3 * nodes.length }));
  const lease = admit(() => budget.allocate(5 * nodes.length + 1));
  try {
    const point = [];
    for (const { id } of nodes) {
      for (const axis of [0, 1] as const) {
        const numerator = exactTicks(boxes[id]![axis]);
        if (numerator === undefined) return;
        point.push({ numerator, denominator: 1n });
      }
    }
    const checked = verify(
      expectProof(scope, "nonempty"),
      { scope, rule: "membership", point },
      budget,
    );
    if (checked.kind === "checked") return checked.claim;
  } finally {
    lease.release();
  }
}

/** Freeze approved facts before the engine can return a different geometry.
 * Unsupported source capabilities continue through the established path. */
export function prepareStatedSource(
  source: SourceMap,
  problem: LayoutProblem,
  measurer: Measurer,
  profile: PlacementProfile = "stated",
): StatedSourceAuthority | undefined {
  const widthEm = measurementWidth(measurer);
  if (
    fontTableMeasurer.measure !== measureLabel ||
    (measurer !== fontTableMeasurer &&
      (widthEm === undefined || profile !== "stated"))
  )
    return undefined;
  let request: MeasuredPlacement | undefined;
  try {
    request = openMeasuredPlacement(
      source,
      problem,
      measurer,
      createInvocation().invocation,
      profile,
    );
    return authority(request, problem.edges.length === 0);
  } catch {
    // The established stage owns public fallback and diagnostics.
  }
  request?.release();
  return undefined;
}

function sourceMembership(
  compiled: CompiledSource,
  budget: Budget,
): StatedSourceAuthority["membership"] {
  return (scope, boxes) => {
    try {
      return proveMembership(compiled, budget, boxes, scope);
    } catch {
      return undefined;
    }
  };
}

function authority(
  request: MeasuredPlacement,
  routeFree: boolean,
): StatedSourceAuthority {
  const { compiled, budget, rank } = request;
  const selections = selectionOwner(request);
  const membership = sourceMembership(compiled, budget);
  return {
    ...request,
    request,
    ...selections,
    reuse(proposal) {
      try {
        return routeFree && admitUnchanged(compiled, budget, proposal, rank);
      } catch {
        return false;
      }
    },
    membership,
    admitsDrawing(boxes) {
      const checked = membership(compiled.scope, boxes);
      checked?.release();
      return checked !== undefined;
    },
    conditionalAxis: conditionalAxis(compiled.scope, budget),
    acceptWinning: acceptWinning({ budget, membership }, compiled.scope),
    projection: (scope = compiled.scope) =>
      borrowStatedSource(compiled, scope, budget),
    exclusion(boxes) {
      if (!sourceDimensionsMatch(compiled, boxes)) return undefined;
      return (axis, model, proof) =>
        verifySourceExclusion(compiled, budget, axis, model, proof);
    },
  };
}
