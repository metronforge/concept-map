import type { Budget } from "../math/budget.js";
import { inspectClaim, type CheckedClaim } from "../math/proof.js";
import {
  missingMeasurement,
  unsafeMeasurement,
  type MeasuredRevision,
} from "../shadow/snapshot.js";
import { interruption } from "../shadow/work.js";
import type { LayoutResult } from "../types.js";
import { compatibleProposal, pointBoxes } from "./compatibility.js";

function admitMember(
  measurement: MeasuredRevision,
  claim: CheckedClaim,
  original: LayoutResult,
  rank: 0 | 1,
) {
  const evidence = inspectClaim(claim);
  if (evidence?.kind !== "member") return undefined;
  const nodes = pointBoxes(measurement, evidence.point);
  if (!nodes || !compatibleProposal(nodes, original, rank)) return undefined;
  return Object.entries(nodes).every(([id, box]) =>
    box.every((value, i) => value === original.nodes[id]![i]),
  )
    ? original
    : { ...original, nodes };
}

export function keepCandidate(
  measurement: MeasuredRevision,
  claim: CheckedClaim,
  rank: 0 | 1,
  budget: Budget,
  release: () => void,
) {
  return Object.freeze({
    kind: "member" as const,
    accept(original: LayoutResult) {
      const count = measurement.nodes.length;
      const paid = budget.charge({ work: 2 * count * count + count });
      if (paid.kind !== "allowed") return undefined;
      const scratch = budget.allocate(6 * count);
      if (scratch.kind !== "allowed") return undefined;
      try {
        return admitMember(measurement, claim, original, rank);
      } finally {
        scratch.value.release();
      }
    },
    release,
  });
}

export function stopped(error: unknown) {
  if (error === missingMeasurement || error === unsafeMeasurement)
    return {
      kind: "unsupported",
      reason:
        error === missingMeasurement
          ? "missing-measurement"
          : "unsafe-measurement",
    } as const;
  return interruption(error);
}
