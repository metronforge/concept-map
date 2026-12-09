import type { Budget } from "../math/budget.js";
import type { Occurrence } from "../math/formula.js";
import {
  requireCompiledSource,
  type CompiledSource,
} from "../shadow/compile.js";
import { sourceOfMeasurement } from "../shadow/snapshot.js";
import { admit } from "../shadow/work.js";
import type { SourceMap } from "../../schema.js";

type Hint = NonNullable<SourceMap["layout"]>["hints"][number];
type Axis = 0 | 1;
type Row = Readonly<{
  axis: Axis;
  role: string;
  op: "eq" | "le";
  right: bigint;
  terms: readonly (readonly [id: string, coefficient: bigint])[];
}>;
type Size = (id: string, axis: Axis) => bigint;

const equal = "eq" as const;
const scaled = (value: number) => BigInt(value * 64);

function anchors(hint: Extract<Hint, { kind: "pin" }>, size: Size): Row[] {
  return ([0, 1] as const).map((axis) => ({
    axis,
    role: "pin",
    op: equal,
    right: scaled(hint.at[axis]) * 2n - size(hint.node, axis),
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

function originalFrame(compilation: CompiledSource, ids: readonly string[]) {
  const { measurement, model, scope } = compilation;
  return (
    model === scope.model &&
    model.measurement === measurement.label &&
    model.space.frame === "source-leading-edges" &&
    scope.branch.kind === "true" &&
    scope.selection.kind === "true" &&
    scope.domain.space === model.space &&
    scope.domain.kind === "grid" &&
    scope.domain.step.numerator === 1n &&
    scope.domain.step.denominator === 1n &&
    model.space.coordinates.length === ids.length * 2 &&
    model.space.coordinates.every(
      ({ id, unit }, i) =>
        unit === "layout-tick" &&
        id === JSON.stringify([ids[Math.floor(i / 2)], i % 2 ? "y" : "x"]),
    )
  );
}

/** Independently replay the complete conjunction from the actual frozen source.
 * No compiler row helpers or engine proposal participate in correspondence. */
export function corresponds(
  compilation: CompiledSource,
  budget: Budget,
): boolean {
  requireCompiledSource(compilation);
  const source = sourceOfMeasurement(compilation.measurement);
  const hints = source.layout?.hints ?? [];
  const ids = compilation.measurement.nodes.map(({ id }) => id);
  const { groups } = compilation.model.ledger;
  if (
    !originalFrame(compilation, ids) ||
    Object.keys(source.lanes).length ||
    Object.keys(source.edges).length ||
    groups.length !== hints.length ||
    ids.length !== Object.keys(source.nodes).length ||
    !ids.every((id) => Object.hasOwn(source.nodes, id))
  )
    return false;
  const size: Size = (id, axis) =>
    scaled(compilation.measurement.nodes[ids.indexOf(id)]!.attachment[axis]);
  const rank = source.direction === "right" ? 0 : 1;
  return hints.every((hint, i) => {
    const path = `layout.hints[${i}]`;
    const rows = expected(hint, size, rank);
    const { id, formula } = groups[i]!;
    if (
      !rows ||
      path !== id ||
      formula.kind !== "and" ||
      formula.children.length !== rows.length
    )
      return false;
    admit(() => budget.charge({ work: rows.length * (1 + 2 * ids.length) }));
    return formula.children.every(
      (child, j) =>
        child.kind === "atom" &&
        matchesRow(child.occurrence, rows[j]!, ids, path, j),
    );
  });
}
