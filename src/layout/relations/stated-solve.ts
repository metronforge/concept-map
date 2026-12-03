import type { StatedRelation } from "../problem.js";
import { statedRows } from "./stated-rows.js";
import type { Axis, StatedRow } from "./stated-rows.js";
import { solveAxis } from "./stated-axis.js";
import { checkStatedCertificate } from "./stated-certificate.js";
import type { Box, StatedInput, StatedOutcome } from "./stated-types.js";
import { axisIndex, rankAxisOf } from "./stated-types.js";

export type {
  Box,
  StatedInput,
  StatedOutcome,
  StatedCertificate,
  StatedProofSource,
  CertificateRow,
} from "./stated-types.js";
export { STATED_MODEL } from "./stated-types.js";

function moved(
  boxes: Record<string, Box>,
  axis: Axis,
  at: ReadonlyMap<string, number>,
): Record<string, Box> {
  const i = axisIndex(axis);
  return Object.fromEntries(
    Object.entries(boxes).map(([id, box]) => {
      const value = at.get(id);
      if (value === undefined) return [id, box];
      const next = [...box] as [number, number, number, number];
      next[i] = value;
      return [id, next];
    }),
  );
}

function placeInOrder(
  input: StatedInput,
  accepted: readonly StatedRelation[],
  subjects: readonly string[],
  order: readonly [Axis, Axis],
): StatedOutcome {
  let boxes: Record<string, Box> = { ...input.boxes };
  const authored = authoredRows(input, accepted);
  for (const [k, axis] of order.entries()) {
    const outcome = solveAxis({
      accepted,
      options: {
        input,
        boxes,
        axis,
        authored,
        // Apply hard anchors even when the incoming engine drawing misses them.
        released: new Set(input.pins.map((pin) => pin.node)),
        deferred: new Set(),
        engine: true,
      },
      subjects,
      deferrable: k === 0,
    });
    if (outcome.status !== "placed") return outcome;
    boxes = moved(boxes, axis, outcome.positions);
  }
  return { status: "placed", boxes };
}

function authoredRows(
  input: StatedInput,
  accepted: readonly StatedRelation[],
): StatedRow[] {
  const sizes = new Map(
    Object.entries(input.boxes).map(([id, b]) => [id, [b[2], b[3]] as const]),
  );
  const gapOf = (axis: Axis) =>
    axis === rankAxisOf(input) ? input.rankGap : input.crossGap;
  return accepted.flatMap((hint) => statedRows(hint, sizes, gapOf));
}

/** Place the accepted relations axis by axis, trying the rank axis first.
 * Unmoved boxes keep their exact engine coordinates. */
export function placeStated(
  input: StatedInput,
  accepted: readonly StatedRelation[],
): StatedOutcome {
  const rankAxis = rankAxisOf(input);
  const other: Axis = rankAxis === "x" ? "y" : "x";
  // Nodes a hint positions relative to others move first.
  const subjects = accepted.flatMap((hint) =>
    hint.kind === "relation" || hint.kind === "between"
      ? [hint.node]
      : hint.nodes.slice(1),
  );
  const first = placeInOrder(input, accepted, subjects, [rankAxis, other]);
  const second =
    first.status === "placed" || first.status === "contradiction"
      ? first
      : placeInOrder(input, accepted, subjects, [other, rankAxis]);
  const outcome =
    second.status === "placed" || second.status === "contradiction"
      ? second
      : first;
  // Never report a contradiction the independent checker does not accept.
  if (
    outcome.status === "contradiction" &&
    !checkStatedCertificate(input, accepted, outcome.certificate)
  )
    return {
      status: "undecided",
      axis: outcome.certificate.axis,
      reason: "the contradiction certificate did not check",
    };
  return outcome;
}
