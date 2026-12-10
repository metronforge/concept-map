import type { Occurrence } from "../math/formula.js";
import {
  intermediate,
  spacingRows,
  type Axis,
  type Hint,
  type Row,
  type Size,
} from "./source-row.js";

const equal = "eq" as const;
const scaled = (value: number) => BigInt(value * 64);

function anchors(hint: Extract<Hint, { kind: "pin" }>, size: Size): Row[] {
  return ([0, 1] as const).map((axis) => ({
    axis,
    role: "pin",
    op: equal,
    right: scaled(2 * hint.at[axis]) - size(hint.node, axis),
    terms: [[hint.node, 2n]],
  }));
}

function facing(
  hint: Extract<Hint, { kind: "relation" }>,
  size: Size,
  rank: Axis,
): Row[] {
  const axis = hint.side === "left" || hint.side === "right" ? 0 : 1;
  const after = hint.side === "right" || hint.side === "below";
  const near = after ? hint.of : hint.node;
  const far = after ? hint.node : hint.of;
  const gap = scaled(hint.gap ?? (axis === rank ? 64 : 32));
  return [
    {
      axis,
      role: "relation",
      op: hint.exact ? equal : "le",
      right: -(size(near, axis) + gap),
      terms: [
        [near, 1n],
        [far, -1n],
      ],
    },
  ];
}

function alignment(
  hint: Extract<Hint, { kind: "sameRank" | "align" }>,
  size: Size,
  rank: Axis,
): Row[] {
  const sameRank = hint.kind === "sameRank";
  const axis = sameRank ? rank : hint.same === "x" ? 0 : 1;
  const coefficient = sameRank ? 1n : 2n;
  const multiplier =
    sameRank || hint.anchor === "start"
      ? 0n
      : hint.anchor === "centre"
        ? 1n
        : 2n;
  const base = hint.nodes[0]!;
  return hint.nodes.slice(1).map((id) => ({
    axis,
    role: sameRank ? "same-rank" : "align",
    op: equal,
    right: (size(base, axis) - size(id, axis)) * multiplier,
    terms: [
      [id, coefficient],
      [base, -coefficient],
    ],
  }));
}

export function sourceHintRows(
  hint: Hint,
  size: Size,
  rank: Axis,
): Row[] | undefined {
  if (hint.kind === "pin") return anchors(hint, size);
  if (hint.kind === "relation") return facing(hint, size, rank);
  if (hint.kind === "between") return intermediate(hint, size);
  if (hint.kind === "equalSpacing") return spacingRows(hint, size, rank);
  if (hint.kind === "align" || hint.kind === "sameRank")
    return alignment(hint, size, rank);
}

export function matchesSourceRow(
  row: Occurrence,
  description: Row,
  nodeIds: readonly string[],
  path: string,
  i: number,
  checkId = true,
): boolean {
  const { axis, role, op, right, terms } = description;
  const axisName = axis ? "y" : "x";
  if (
    (checkId && row.id !== `${path}#${i}`) ||
    row.origin !== `${path}:${axisName}:${role}` ||
    row.row.relation !== op ||
    row.row.bound.denominator !== 1n ||
    row.row.bound.numerator !== right ||
    row.row.coefficients.length !== 2 * nodeIds.length
  )
    return false;
  return row.row.coefficients.every(({ numerator, denominator }, j) => {
    const id = nodeIds[Math.floor(j / 2)];
    const weight =
      j % 2 === axis
        ? terms.reduce(
            (value, [key, coefficient]) =>
              value + (key === id ? coefficient : 0n),
            0n,
          )
        : 0n;
    return denominator === 1n && numerator === weight;
  });
}
