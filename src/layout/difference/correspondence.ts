import type { Budget } from "../math/budget.js";
import type { Occurrence } from "../math/formula.js";
import {
  requireCompiledSource,
  type CompiledSource,
} from "../shadow/compile.js";
import { sourceOfMeasurement } from "../shadow/snapshot.js";
import { admit } from "../shadow/work.js";
import { correspondsLaneTail } from "./correspondence-lanes.js";
import { originalFrame } from "./correspondence-frame.js";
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

function expected(hint: Hint, size: Size, rank: Axis): Row[] | undefined {
  if (hint.strength !== "required") return undefined;
  if (hint.kind === "pin") return anchors(hint, size);
  if (hint.kind === "relation") return facing(hint, size, rank);
  if (hint.kind === "between") return intermediate(hint, size);
  if (hint.kind === "equalSpacing") return spacingRows(hint, size, rank);
  if (hint.kind === "align" || hint.kind === "sameRank")
    return alignment(hint, size, rank);
}

function matchesRow(
  row: Occurrence,
  description: Row,
  nodeIds: readonly string[],
  path: string,
  i: number,
): boolean {
  const { axis, role, op, right, terms } = description;
  const axisName = axis ? "y" : "x";
  if (
    row.id !== `${path}#${i}` ||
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

function correspondsGroup(
  group: CompiledSource["model"]["ledger"]["groups"][number] | undefined,
  hint: Hint,
  index: number,
  size: Size,
  rank: Axis,
  ids: readonly string[],
  budget: Budget,
) {
  const path = `layout.hints[${index}]`;
  const rows = expected(hint, size, rank);
  if (
    !rows ||
    path !== group?.id ||
    group.formula.kind !== "and" ||
    group.formula.children.length !== rows.length
  )
    return false;
  admit(() => budget.charge({ work: rows.length * (1 + 2 * ids.length) }));
  return group.formula.children.every(
    (child, j) =>
      child.kind === "atom" &&
      matchesRow(child.occurrence, rows[j]!, ids, path, j),
  );
}

function correspondsToHints(
  compilation: CompiledSource,
  budget: Budget,
  requiredOnly: boolean,
): boolean {
  requireCompiledSource(compilation);
  const source = sourceOfMeasurement(compilation.measurement);
  const hints = source.layout?.hints ?? [];
  const ids = compilation.measurement.nodes.map(({ id }) => id);
  const { groups } = compilation.model.ledger;
  if (
    !originalFrame(compilation, ids) ||
    (!requiredOnly && Object.keys(source.lanes).length) ||
    (!requiredOnly && Object.keys(source.edges).length) ||
    (!requiredOnly && groups.length !== hints.length) ||
    ids.length !== Object.keys(source.nodes).length ||
    !ids.every((id) => Object.hasOwn(source.nodes, id))
  )
    return false;
  const size: Size = (id, axis) =>
    scaled(compilation.measurement.nodes[ids.indexOf(id)]!.attachment[axis]);
  const rank = source.direction === "right" ? 0 : 1;
  let position = 0;
  for (const [i, hint] of hints.entries()) {
    if (requiredOnly) {
      admit(() => budget.charge({ work: 1 }));
      if (hint.strength !== "required") continue;
    }
    if (!correspondsGroup(groups[position++], hint, i, size, rank, ids, budget))
      return false;
  }
  return correspondsLaneTail(source, compilation, position, budget);
}

/** Independently replay the exact envelope, including its source shape. */
export function corresponds(
  compilation: CompiledSource,
  budget: Budget,
): boolean {
  return correspondsToHints(compilation, budget, false);
}

/** Check the mandatory coordinate predicates. Preferred hints and drawn
 * arrows supply no premises. Route compatibility remains a separate check. */
export function correspondsRequired(
  compilation: CompiledSource,
  budget: Budget,
): boolean {
  return correspondsToHints(compilation, budget, true);
}
