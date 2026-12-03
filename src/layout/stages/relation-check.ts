import type { SourceMap, ResolvedMap } from "../../schema.js";
import type { ConstraintVerdict, StatedRelation } from "../problem.js";
import { constraintName } from "../hints.js";

/** Half a grid step: hand drawings off the 1/64 grid may still pass. */
export const RELATION_TOLERANCE = 1 / 128;
/** Spacing used when a stated relation gives no gap, per physical axis. */
export const RANK_GAP = 64;
export const CROSS_GAP = 32;

type Box = readonly [number, number, number, number];
type Axis = "x" | "y";
const index = (axis: Axis) => (axis === "x" ? 0 : 1);
// Grid values are exact binary fractions; allow only floating-point roundoff.
const within = (value: number, limit: number) =>
  value <= limit + Number.EPSILON * 64 * Math.max(1, Math.abs(limit));

/** The layout's spacing on an axis: along the rank direction or across it. */
export function axisGap(source: SourceMap | ResolvedMap, axis: Axis): number {
  const rank: Axis = source.direction === "right" ? "x" : "y";
  return axis === rank ? RANK_GAP : CROSS_GAP;
}

function anchor(box: Box, axis: Axis, at: "start" | "centre" | "end") {
  const i = index(axis);
  return (
    box[i] + (at === "start" ? 0 : at === "end" ? box[i + 2] : box[i + 2] / 2)
  );
}

function relationVerdict(
  hint: Extract<StatedRelation, { kind: "relation" }>,
  source: SourceMap | ResolvedMap,
  boxes: readonly Box[],
) {
  const [node, of] = boxes;
  const axis: Axis = hint.side === "right" || hint.side === "left" ? "x" : "y";
  const i = index(axis);
  const after = hint.side === "right" || hint.side === "below";
  const gap = after
    ? node[i] - (of[i] + of[i + 2])
    : of[i] - (node[i] + node[i + 2]);
  const stated = hint.gap ?? axisGap(source, axis);
  const holds = hint.exact
    ? within(Math.abs(gap - stated), RELATION_TOLERANCE)
    : within(stated - gap, RELATION_TOLERANCE);
  return {
    holds,
    detail: `gap ${gap}, stated ${hint.exact ? "exactly" : "at least"} ${stated}`,
  };
}

function alignVerdict(
  hint: Extract<StatedRelation, { kind: "align" }>,
  boxes: readonly Box[],
) {
  const values = boxes.map((box) => anchor(box, hint.same, hint.anchor));
  const spread = Math.max(...values) - Math.min(...values);
  return {
    holds: within(spread, RELATION_TOLERANCE),
    detail: `${hint.anchor} spread ${spread} on ${hint.same}`,
  };
}

function betweenVerdict(
  hint: Extract<StatedRelation, { kind: "between" }>,
  boxes: readonly Box[],
) {
  const [node, from, to] = boxes;
  const [k, n] = hint.at;
  const deviations = hint.axes.map((axis) => {
    const target =
      ((n - k) * anchor(from, axis, "centre") +
        k * anchor(to, axis, "centre")) /
      n;
    return [axis, anchor(node, axis, "centre") - target] as const;
  });
  return {
    holds: deviations.every(([, d]) => within(Math.abs(d), RELATION_TOLERANCE)),
    detail: deviations.map(([axis, d]) => `${axis} deviation ${d}`).join(", "),
  };
}

function spacingVerdict(
  hint: Extract<StatedRelation, { kind: "equalSpacing" }>,
  source: SourceMap | ResolvedMap,
  boxes: readonly Box[],
) {
  const i = index(hint.axis);
  const gaps = boxes
    .slice(1)
    .map((box, j) => box[i] - (boxes[j][i] + boxes[j][i + 2]));
  const mean = gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length;
  const minimum = axisGap(source, hint.axis);
  const holds = gaps.every(
    (gap) =>
      within(Math.abs(gap - mean), RELATION_TOLERANCE) &&
      within(minimum - gap, RELATION_TOLERANCE),
  );
  return {
    holds,
    detail: `gaps ${gaps.join(", ")} on ${hint.axis}, at least ${minimum}`,
  };
}

const members = (hint: StatedRelation): readonly string[] =>
  hint.kind === "align" || hint.kind === "equalSpacing"
    ? hint.nodes
    : hint.kind === "relation"
      ? [hint.node, hint.of]
      : [hint.node, ...hint.of];

/** Judge a stated relation from the drawn boxes only. */
export function statedRelationVerdict(
  hint: StatedRelation,
  source: SourceMap | ResolvedMap,
  resolved: ResolvedMap,
): ConstraintVerdict {
  const ids = members(hint);
  const missing = ids.filter((id) => !resolved.nodes[id]?.box);
  if (missing.length)
    return {
      ...hint,
      holds: false,
      message: `${constraintName(hint)}: no box for ${missing.join(", ")}`,
    };
  const boxes = ids.map((id) => resolved.nodes[id].box as Box);
  const { holds, detail } =
    hint.kind === "relation"
      ? relationVerdict(hint, source, boxes)
      : hint.kind === "align"
        ? alignVerdict(hint, boxes)
        : hint.kind === "between"
          ? betweenVerdict(hint, boxes)
          : spacingVerdict(hint, source, boxes);
  return {
    ...hint,
    holds,
    message: `${constraintName(hint)}: ${holds ? "honoured" : "not honoured"} (${detail})`,
  };
}
