import type { SourceMap } from "../../schema.js";
import { statedHints } from "../hints.js";
import { isStatedRelation } from "../problem.js";
import { exactTicks, TICKS_PER_UNIT } from "../relations/space.js";
import {
  statedRows,
  type Axis,
  type StatedRow,
} from "../relations/stated-rows.js";
import { axisGap } from "../stages/relation-check.js";
import type { StatedHint } from "../types.js";

type Term = readonly [id: string, weight: bigint];
export interface Row {
  readonly axis: Axis;
  readonly relation: "eq" | "le";
  readonly terms: readonly Term[];
  readonly bound: bigint;
  readonly role: string;
}

function exact(value: number | bigint): bigint {
  if (typeof value === "bigint") return value;
  if (!Number.isSafeInteger(value)) throw new RangeError("Unsafe measured row");
  return BigInt(value);
}

function toRow(
  row: StatedRow,
  sizes: ReadonlyMap<string, readonly [number, number]>,
): Row {
  const { axis, role } = row.origin;
  if (row.kind === "linear")
    return {
      axis,
      role,
      relation: "eq",
      terms: row.row.terms.map(({ variable, coefficient }) => [
        variable,
        exact(coefficient),
      ]),
      bound: exact(row.row.constant),
    };
  const { from, to, size, gap, kind } = row.relation;
  const extent = size ? sizes.get(size)![axis === "x" ? 0 : 1] : 0;
  const distance = exact(extent * TICKS_PER_UNIT) + exact(gap * TICKS_PER_UNIT);
  return {
    axis,
    role,
    relation: kind === "equal" ? "eq" : "le",
    terms: [
      [from, 1n],
      [to, -1n],
    ],
    bound: -distance,
  };
}

function pinRows(
  hint: Extract<StatedHint, { kind: "pin" }>,
  sizes: ReadonlyMap<string, readonly [number, number]>,
): Row[] {
  const measured = sizes.get(hint.node)!;
  return (["x", "y"] as const).map((axis, i) => ({
    axis,
    role: "pin",
    relation: "eq",
    terms: [[hint.node, 2n]],
    bound:
      exact(hint.at[i]! * 2 * TICKS_PER_UNIT) -
      exact(measured[i]! * TICKS_PER_UNIT),
  }));
}

export function hintRows(
  map: SourceMap,
  hint: StatedHint,
  sizes: ReadonlyMap<string, readonly [number, number]>,
): Row[] {
  if (isStatedRelation(hint))
    return statedRows(hint, sizes, (axis) => axisGap(map, axis)).map((row) =>
      toRow(row, sizes),
    );
  if (hint.kind === "pin") return pinRows(hint, sizes);
  if (hint.kind !== "sameRank")
    throw new TypeError("Unsupported mandatory source fact");
  const axis = map.direction === "right" ? "x" : "y";
  return hint.nodes.slice(1).map((id) => ({
    axis,
    role: "same-rank",
    relation: "eq",
    terms: [
      [id, 1n],
      [hint.nodes[0]!, -1n],
    ],
    bound: 0n,
  }));
}

export function unsupportedPaths(
  map: SourceMap,
  shadowEnvelopes = true,
): readonly string[] {
  const paths =
    shadowEnvelopes && Object.keys(map.lanes).length ? ["lanes"] : [];
  for (const hint of statedHints(map)) {
    if (hint.strength !== "required") continue;
    if (shadowEnvelopes && (hint.kind === "free" || hint.kind === "side"))
      paths.push(hint.path);
    if (
      hint.kind === "pin" &&
      hint.at.some((value) => exactTicks(2 * value) === undefined)
    )
      paths.push(hint.path);
  }
  return Object.freeze(paths);
}

export function rowCount(hint: StatedHint) {
  switch (hint.kind) {
    case "between":
      return hint.axes.length;
    case "pin":
      return 2;
    case "align":
    case "sameRank":
      return hint.nodes.length - 1;
    case "equalSpacing":
      return 2 * hint.nodes.length - 3;
    default:
      return 1;
  }
}
