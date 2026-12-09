import type { SourceMap } from "../schema.js";
import { compatibleDeclaredLanes } from "./difference/lane-compatibility.js";
import { compatibleProposal } from "./difference/compatibility.js";
import { correspondsRequired } from "./difference/correspondence.js";
import { createBudget, type Budget } from "./math/budget.js";
import { createInvocation } from "./math/invocation.js";
import { expectProof } from "./math/proof-context.js";
import { verify } from "./math/proof.js";
import { fontTableMeasurer, measureLabel } from "./measure.js";
import type { Measurer } from "./ports.js";
import type { LayoutProblem } from "./problem.js";
import type { StatedInput } from "./relations/stated-types.js";
import { verifySourceExclusion } from "./relations/stated-source-exclusion.js";
import { exactTicks } from "./relations/space.js";
import {
  compileMeasuredSource,
  type CompiledSource,
} from "./shadow/compile.js";
import { freezeMeasurement, sourceOfMeasurement } from "./shadow/snapshot.js";
import { admit, storage } from "./shadow/work.js";
import type { LayoutResult } from "./types.js";

export interface StatedSourceAuthority {
  readonly compiled: CompiledSource;
  readonly budget: Budget;
  readonly reuse: (proposal: LayoutResult) => boolean;
  readonly exclusion: (
    boxes: LayoutResult["nodes"],
  ) => StatedInput["verifySourceExclusion"];
  readonly release: () => void;
}

const limits = {
  maxBits: 128,
  maxDimension: 24,
  storage: 12000,
  counters: {
    work: 45000,
    arithmetic: 18000,
    proofSteps: 3000,
    booleanNodes: 3000,
    allocatedSlots: 32000,
    admissionSteps: 100,
  },
};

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
): StatedSourceAuthority | undefined {
  if (measurer !== fontTableMeasurer || measurer.measure !== measureLabel)
    return undefined;
  const budget = createBudget(limits, createInvocation().invocation);
  const owner = storage(budget);
  const release = () => {
    owner.release();
    budget.finish();
  };
  try {
    admit(() => budget.checkDimension(2 * problem.nodes.length));
    admit(() => budget.charge({ work: source.layout?.hints.length ?? 0 }));
    const snapshot = freezeMeasurement(
      source,
      problem,
      measurer,
      "stated-source",
      undefined,
      owner,
    );
    const compiled = compileMeasuredSource(snapshot, owner);
    if (correspondsRequired(compiled, budget))
      return authority(
        compiled,
        budget,
        release,
        source.direction === "right" ? 0 : 1,
        problem.edges.length === 0,
      );
  } catch {
    // The established stage owns public fallback and diagnostics.
  }
  release();
  return undefined;
}

function authority(
  compiled: CompiledSource,
  budget: Budget,
  release: () => void,
  rank: 0 | 1,
  routeFree: boolean,
): StatedSourceAuthority {
  return {
    compiled,
    budget,
    release,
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
