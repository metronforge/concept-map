import type { StatedRelation } from "../problem.js";
import { statedRows } from "./stated-rows.js";
import type { Axis, StatedRow } from "./stated-rows.js";
import { solveAxis } from "./stated-axis.js";
import type { AxisSearch } from "./stated-axis.js";
import { movedBoxes, solveFromSource } from "./stated-source-order.js";
import { checkStatedCertificate } from "./stated-certificate.js";
import type {
  Box,
  StatedInput,
  StatedOutcome,
  WinningAxis,
} from "./stated-types.js";
import { rankAxisOf } from "./stated-types.js";
import { requiredPlacement } from "./stated-branch.js";
import { inEngineFrame } from "./stated-frame.js";

export type {
  Box,
  StatedInput,
  StatedOutcome,
  StatedCertificate,
  StatedProofSource,
  CertificateRow,
} from "./stated-types.js";
export { STATED_MODEL } from "./stated-types.js";

function placeInOrder(
  input: StatedInput,
  accepted: readonly StatedRelation[],
  subjects: readonly string[],
  order: readonly [Axis, Axis],
  fromSource = false,
): StatedOutcome {
  let boxes: Record<string, Box> = { ...input.boxes };
  const winning: WinningAxis[] | undefined = input.acceptWinning
    ? []
    : undefined;
  const authored = input.projected ? [] : authoredRows(input, accepted);
  for (const [k, axis] of order.entries()) {
    const search: AxisSearch = {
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
    };
    const first = solveAxis(search);
    const outcome = fromSource ? solveFromSource(search, first) : first;
    if (outcome.status !== "placed") return outcome;
    winning?.push({ axis, model: outcome.model });
    boxes = movedBoxes(boxes, axis, outcome.positions);
  }
  return winning
    ? { status: "placed", boxes, winning, frame: input.conditionalShift }
    : { status: "placed", boxes };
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

const conclusive = (outcome: StatedOutcome) =>
  outcome.status === "placed" ||
  outcome.status === "contradiction" ||
  (outcome.status === "branch" && outcome.selectionExcluded === true);

/** A source point can put unequal boxes in an incompatible edge order.
 * Try both axis orders so either axis can defer separation to the other. */
function placeFromSource(
  input: StatedInput,
  accepted: readonly StatedRelation[],
  subjects: readonly string[],
  order: readonly [Axis, Axis],
): StatedOutcome {
  const first = placeInOrder(input, accepted, subjects, order, true);
  if (conclusive(first) || !requiredPlacement(input, accepted)) return first;
  const second = placeInOrder(
    input,
    accepted,
    subjects,
    [order[1], order[0]],
    true,
  );
  return conclusive(second) ? second : first;
}

/** Place the accepted relations axis by axis, trying the rank axis first.
 * Unmoved boxes keep their exact engine coordinates. */
export const placeStated = (
  input: StatedInput,
  accepted: readonly StatedRelation[],
): StatedOutcome => {
  // Established legacy fallback may try preferences for which no source
  // selection was issued. The base view cannot stand in for those trials.
  const projected =
    input.verifySelectionExclusion ||
    (!accepted.some(({ strength }) => strength === "preferred") &&
      !input.sameRank.some(({ strength }) => strength === "preferred"))
      ? input.sourceRows?.()
      : undefined;
  if (projected === "unresolved" || (projected && !projected.rows))
    return projectionStopped(input);
  try {
    const outcome = inEngineFrame({ ...input, projected }, (framed) =>
      placeAt(framed, accepted),
    );
    return projected && !projected.rows
      ? projectionStopped(input)
      : outcome.status === "placed"
        ? (input.acceptWinning?.(outcome, rankAxisOf(input)) ?? outcome)
        : outcome;
  } finally {
    projected?.release();
  }
};

function projectionStopped(input: StatedInput): StatedOutcome {
  return {
    status: "undecided",
    axis: rankAxisOf(input),
    reason: "the issued source projection did not complete",
  };
}

function placeAt(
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
  const second = conclusive(first)
    ? first
    : placeInOrder(input, accepted, subjects, [other, rankAxis]);
  // The engine's order is only an assumption: when both axis orders
  // conflict with it, read the order from a placement of the source rows.
  const third = conclusive(second)
    ? second
    : placeFromSource(input, accepted, subjects, [rankAxis, other]);
  const outcome = conclusive(third)
    ? third
    : ([first, second, third].find(({ status }) => status === "grid") ?? first);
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
