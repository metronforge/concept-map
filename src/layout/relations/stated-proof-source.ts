import { EMPTY_LANE_EXTENT } from "../lane-policy.js";
import type { StatedRelation } from "../problem.js";
import type {
  StatedInput,
  StatedProofSource,
  StatedCertificate,
  CertificateRow,
} from "./stated-types.js";
import type { Axis } from "./stated-rows.js";
import { STATED_MODEL } from "./stated-types.js";
import { TICKS_PER_UNIT } from "../math/space.js";
import { measuredSizes } from "../math/stated-measurements.js";

/** Preserve the exact source model alongside the weighted original rows. */
export function sourceCertificate(
  input: StatedInput,
  accepted: readonly StatedRelation[],
  axis: Axis,
  rows: CertificateRow[],
): StatedCertificate {
  return {
    model: STATED_MODEL,
    axis,
    source: proofSource(input, accepted),
    sizes: measuredSizes(input.boxes),
    rows,
  };
}

/** Detach plain proof data from the caller's mutable source objects. */
export function proofSource(
  input: StatedInput,
  accepted: readonly StatedRelation[],
): StatedProofSource {
  const source: StatedProofSource = {
    direction: input.direction,
    rankGap: input.rankGap,
    crossGap: input.crossGap,
    lanes: input.lanes.map(({ id, nodes }) => ({ id, nodes })),
    pins: input.pins,
    sameRank: input.sameRank.filter((g) => g.strength === "required"),
    hints: accepted.filter((h) => h.strength === "required"),
    policy: {
      ticksPerUnit: TICKS_PER_UNIT,
      sizeRounding: "ceil",
      pinAnchor: "exact-centre",
      sameRankAnchor: "leading-edge",
      centreEncoding: "doubled",
      laneGap: 0,
      emptyLaneExtent: EMPTY_LANE_EXTENT,
    },
  };
  return JSON.parse(JSON.stringify(source)) as StatedProofSource;
}

/** Compare plain JSON data without relying on object key order after replay. */
export function sameProofSource(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== "object" || !a || typeof b !== "object" || !b) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const left = Object.entries(a);
  const right = new Map(Object.entries(b));
  return (
    left.length === right.size &&
    left.every(
      ([key, value]) =>
        right.has(key) && sameProofSource(value, right.get(key)),
    )
  );
}
