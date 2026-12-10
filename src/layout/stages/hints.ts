import type { SourceMap, ResolvedMap } from "../../schema.js";
import { statedHints, constraintName } from "../hints.js";
import type { ConstraintVerdict } from "../problem.js";
import { isStatedRelation } from "../problem.js";
import {
  RELATION_TOLERANCE,
  statedRelationVerdict,
  type DrawnBoxes,
} from "./relation-check.js";
import type { StatedHint } from "../types.js";
import { polylines } from "./paths.js";

function sideHolds(
  hint: Extract<StatedHint, { kind: "side" }>,
  source: SourceMap | ResolvedMap,
  resolved: ResolvedMap,
): boolean {
  const edge = source.edges[hint.edge];
  const box = edge && resolved.nodes[edge[hint.end]]?.box;
  const path = resolved.edges[hint.edge]?.path;
  if (!box || !path) return false;
  const lines = polylines(path, true);
  if (lines.length !== 1) return false;
  const point = hint.end === "from" ? lines[0][0] : lines[0].at(-1)!;
  const axis = hint.side === "left" || hint.side === "right" ? 0 : 1;
  const other = 1 - axis;
  const boundary =
    box[axis] +
    (hint.side === "right" || hint.side === "bottom" ? box[axis + 2] : 0);
  // Permit only floating-point roundoff, not a visible gap from the box.
  const epsilon = (a: number) =>
    Number.EPSILON *
    8 *
    Math.max(Math.abs(box[a]), box[a + 2], Math.abs(point[a]));
  return (
    Math.abs(point[axis] - boundary) <= epsilon(axis) &&
    point[other] >= box[other] - epsilon(other) &&
    point[other] <= box[other] + box[other + 2] + epsilon(other)
  );
}

function pinVerdict(
  hint: Extract<StatedHint, { kind: "pin" }>,
  pins: Extract<StatedHint, { kind: "pin" }>[],
  resolved: ResolvedMap,
  axis: number,
): ConstraintVerdict {
  const box = resolved.nodes[hint.node]?.box;
  const distance = box
    ? Math.hypot(...hint.at.map((at, i) => box[i] + box[i + 2] / 2 - at))
    : Infinity;
  const holds =
    hint.strength === "required"
      ? distance <= 1e-6
      : !box ||
          pins.some((other) => {
            const target = resolved.nodes[other.node]?.box;
            const order = Math.sign(hint.at[1 - axis] - other.at[1 - axis]);
            return (
              Math.round(other.at[axis] * 64) ===
                Math.round(hint.at[axis] * 64) &&
              (!target ||
                Math.abs(box[axis] - target[axis]) > RELATION_TOLERANCE ||
                (order &&
                  Math.sign(box[1 - axis] - target[1 - axis]) !== order))
            );
          })
        ? false
        : null;
  return {
    ...hint,
    holds,
    message: `${constraintName(hint)}: distance: ${distance}`,
  };
}

export function sameRankHolds(
  nodes: readonly string[],
  resolved: DrawnBoxes,
  axis: number,
): boolean {
  const positions = nodes.flatMap((id) => resolved.nodes[id]?.box[axis] ?? []);
  return (
    positions.length === nodes.length &&
    Math.max(...positions) - Math.min(...positions) <= RELATION_TOLERANCE
  );
}

/** Geometry is authoritative; rank exclusion cannot be inferred from it. */
export function checkHints(
  source: SourceMap | ResolvedMap,
  resolved: ResolvedMap,
): ConstraintVerdict[] {
  const axis = source.direction === "right" ? 0 : 1;
  const hints = statedHints(source);
  const pins = hints.filter(
    (h): h is Extract<StatedHint, { kind: "pin" }> =>
      h.kind === "pin" && h.strength !== "required",
  );
  return hints.map((hint): ConstraintVerdict => {
    if (hint.kind === "pin") return pinVerdict(hint, pins, resolved, axis);
    if (isStatedRelation(hint))
      return statedRelationVerdict(hint, source, resolved);
    if (hint.kind === "free")
      return {
        ...hint,
        holds: null,
        message: `${constraintName(hint)}: not verifiable from the drawing`,
      };
    const holds =
      hint.kind === "side"
        ? sideHolds(hint, source, resolved)
        : sameRankHolds(hint.nodes, resolved, axis);
    return {
      ...hint,
      holds,
      message: `${constraintName(hint)}: ${holds ? "honoured" : "not honoured"}`,
    };
  });
}
