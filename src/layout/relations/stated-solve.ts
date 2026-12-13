import type { StatedRelation } from "../problem.js";
import { statedRows } from "./stated-rows.js";
import type { Axis, StatedRow } from "./stated-rows.js";
import { solveAxis } from "./stated-axis.js";
import type { AxisSearch } from "./stated-axis.js";
import { movedBoxes, solveFromSource } from "./stated-source-order.js";
import { checkStatedCertificate } from "./stated-certificate.js";
import type { Box, StatedInput, StatedOutcome } from "./stated-types.js";
import { rankAxisOf } from "./stated-types.js";
import { requiredPlacement } from "./stated-branch.js";
import { inEngineFrame } from "./stated-frame.js";
import { searchSides } from "./stated-joint.js";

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
  // Includes preference trials, restored prefixes and both side searches.
  input.attempt?.();
  let boxes: Record<string, Box> = { ...input.boxes };
  const authored = authoredRows(input, accepted);
  for (const [k, axis] of order.entries()) {
    const search: AxisSearch = {
      accepted,
      options: {
        input,
        boxes,
        axis,
        authored,
        // Apply hard anchors even when the incoming engine drawing misses them.
        released: new Set(
          [...input.pins, ...(input.preferredPins ?? [])].map((p) => p.node),
        ),
        deferred: new Set(),
        engine: true,
      },
      subjects,
      deferrable: k === 0,
    };
    const first = solveAxis(search);
    const outcome = fromSource ? solveFromSource(search, first) : first;
    if (outcome.status !== "placed") return outcome;
    boxes = movedBoxes(boxes, axis, outcome.positions);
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
  return inEngineFrame(input, (framed) => placeAt(framed, accepted));
};

function placeAt(
  input: StatedInput,
  accepted: readonly StatedRelation[],
): StatedOutcome {
  const rankAxis = rankAxisOf(input);
  const other: Axis = rankAxis === "x" ? "y" : "x";
  const subjects = subjectsOf(input, accepted);
  const first = placeInOrder(input, accepted, subjects, [rankAxis, other]);
  const second = conclusive(first)
    ? first
    : placeInOrder(input, accepted, subjects, [other, rankAxis]);
  // The engine's order is only an assumption: when both axis orders
  // conflict with it, read the order from a placement of the source rows.
  const third = conclusive(second)
    ? second
    : placeFromSource(input, accepted, subjects, [rankAxis, other]);
  const settled = conclusive(third)
    ? third
    : ([first, second, third].find(({ status }) => status === "grid") ?? first);
  // Required hints the engine's order cannot hold: choose the sides of the
  // conflicting pairs jointly over both axes (ADR 0035).
  const outcome =
    (settled.status === "branch" &&
      requiredPlacement(input, accepted) &&
      searchSides(input, settled, (sided) =>
        placeInOrder(sided, accepted, subjects, [rankAxis, other]),
      )) ||
    settled;
  return checked(input, accepted, outcome);
}

// Nodes a hint positions relative to others move first.
function subjectsOf(
  input: StatedInput,
  accepted: readonly StatedRelation[],
): string[] {
  return [
    ...accepted.flatMap((hint) =>
      hint.kind === "relation" || hint.kind === "between"
        ? [hint.node]
        : hint.nodes.slice(1),
    ),
    ...input.sameRank.flatMap(({ nodes }) => nodes),
  ];
}

// Never report a contradiction the independent checker does not accept.
function checked(
  input: StatedInput,
  accepted: readonly StatedRelation[],
  outcome: StatedOutcome,
): StatedOutcome {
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
