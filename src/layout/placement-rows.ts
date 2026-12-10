/**
 * The one translation of stated hints into placement rows (ADR 0034): every
 * mandatory and preferred hint becomes rows over leading edges in ticks, one
 * group per hint. Code for a hint kind translates; the placement state solves.
 */
import type { SourceMap } from "../schema.js";
import { isStatedRelation } from "./problem.js";
import { TICKS_PER_UNIT } from "./relations/space.js";
import {
  statedRows,
  type Axis,
  type StatedRow,
} from "./relations/stated-rows.js";
import { axisGap } from "./relation-spacing.js";
import type { StatedHint } from "./types.js";
import type { PlacementRow, RowGroup } from "./math/placement-state.js";

export type Term = readonly [id: string, weight: bigint];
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

const placementRow = (row: Row, id: string): PlacementRow =>
  row.relation === "eq"
    ? { id, relation: "eq", terms: row.terms, bound: row.bound }
    : {
        id,
        relation: "ge",
        terms: row.terms.map(([c, w]) => [c, -w] as const),
        bound: -row.bound,
      };

/** One group per supported hint on each axis it constrains. Free arrows,
 * sides and lanes are routing and engine facts and stay out. */
export function placementGroups(
  map: SourceMap,
  hints: readonly StatedHint[],
  sizes: ReadonlyMap<string, readonly [number, number]>,
): Record<Axis, RowGroup[]> {
  const groups: Record<Axis, RowGroup[]> = { x: [], y: [] };
  for (const hint of hints) {
    if (
      !isStatedRelation(hint) &&
      hint.kind !== "pin" &&
      hint.kind !== "sameRank"
    )
      continue;
    const rows = hintRows(map, hint, sizes);
    for (const axis of ["x", "y"] as const) {
      const own = rows.flatMap((row, i) =>
        row.axis === axis ? [placementRow(row, `${hint.path}#${i}`)] : [],
      );
      if (own.length)
        groups[axis].push({
          id: hint.path,
          strength: hint.strength,
          rows: own,
        });
    }
  }
  return groups;
}
