import type { SourceMap } from "../schema.js";
import { compatibleDeclaredLanes } from "./difference/lane-compatibility.js";
import type { Budget } from "./math/budget.js";
import { createInvocation } from "./math/invocation.js";
import { expectProof } from "./math/proof-context.js";
import { verify } from "./math/proof.js";
import { fontTableMeasurer, measureLabel } from "./measure.js";
import type { Measurer } from "./ports.js";
import type { LayoutProblem } from "./problem.js";
import type { StatedInput } from "./relations/stated-types.js";
import { verifySourceExclusion } from "./relations/stated-source-exclusion.js";
import { exactTicks } from "./relations/space.js";
import type { CompiledSource } from "./shadow/compile.js";
import {
  openMeasuredPlacement,
  type MeasuredPlacement,
  type PlacementProfile,
} from "./shadow/request.js";
import {
  prepareSelectionPredicates,
  type PreparedSelection,
} from "./shadow/selection.js";
import { compatibleProposal } from "./difference/compatibility.js";
import { sourceOfMeasurement } from "./shadow/snapshot.js";
import { admit } from "./shadow/work.js";
import type { LayoutResult } from "./types.js";

export interface StatedSourceAuthority extends MeasuredPlacement {
  readonly request: MeasuredPlacement;
  /** Borrow only while this measured placement request is live. */
  readonly selections: () => readonly PreparedSelection[] | undefined;
  readonly reuse: (proposal: LayoutResult) => boolean;
  readonly exclusion: (
    boxes: LayoutResult["nodes"],
  ) => StatedInput["verifySourceExclusion"];
}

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
  const nodes = compiled.measurement.nodes;
  admit(() =>
    budget.charge({ work: 2 * nodes.length ** 2 + 3 * nodes.length }),
  );
  if (!compatibleLanes(compiled, budget, proposal, rank)) return false;
  const lease = admit(() => budget.allocate(5 * nodes.length + 1));
  try {
    const point = [];
    for (const { id } of nodes) {
      for (const axis of [0, 1] as const) {
        const numerator = exactTicks(proposal.nodes[id]![axis]);
        if (numerator === undefined) return false;
        point.push({ numerator, denominator: 1n });
      }
    }
    const { scope } = compiled;
    const checked = verify(
      expectProof(scope, "nonempty"),
      { scope, rule: "membership", point },
      budget,
    );
    if (checked.kind !== "checked") return false;
    checked.claim.release();
    return true;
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
  if (measurer !== fontTableMeasurer || measurer.measure !== measureLabel)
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

function authority(
  request: MeasuredPlacement,
  routeFree: boolean,
): StatedSourceAuthority {
  const { compiled, budget, rank } = request;
  const selections = selectionOwner(request);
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
    exclusion(boxes) {
      if (
        Object.keys(sourceOfMeasurement(compiled.measurement).lanes).length ||
        !sourceDimensionsMatch(compiled, boxes)
      )
        return undefined;
      return (axis, model, proof) =>
        verifySourceExclusion(compiled, budget, axis, model, proof);
    },
  };
}

function selectionOwner(request: MeasuredPlacement) {
  let prepared:
    ReturnType<typeof prepareSelectionPredicates> | null | undefined;
  return {
    selections() {
      if (request.budget.snapshot().closed) return undefined;
      if (!request.compiled.preferred.length) return [];
      if (prepared === undefined) {
        try {
          prepared = prepareSelectionPredicates(
            request.compiled,
            request.budget,
          );
        } catch {
          prepared = null;
        }
      }
      return prepared?.entries;
    },
    release() {
      prepared?.release();
      request.release();
    },
  };
}
