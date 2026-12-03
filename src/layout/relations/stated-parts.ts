import type { RelationSystem, DifferenceRelation } from "./types.js";
import type { LinearRelation } from "./linear.js";
import type { Axis, RowOrigin, StatedRow } from "./stated-rows.js";
import type { Box, StatedInput } from "./stated-types.js";

/** One axis of the exact model with the origin of every row. */
export interface AxisModel {
  system: RelationSystem;
  rows: LinearRelation[];
  relationOrigins: Map<string, RowOrigin>;
  rowOrigins: RowOrigin[];
  /** Stable ids of the caller rows, in order. */
  rowIds: string[];
}
export interface ModelOptions {
  input: StatedInput;
  boxes: Readonly<Record<string, Box>>;
  axis: Axis;
  authored: readonly StatedRow[];
  /** Nodes whose engine coordinate may move. */
  released: ReadonlySet<string>;
  /** Separations left to the other axis. */
  deferred: ReadonlySet<string>;
  /** False drops every engine-derived row. */
  engine: boolean;
  /** Released nodes held at their engine coordinate plus these ticks. */
  offsets?: ReadonlyMap<string, number>;
}
export type Parts = AxisModel & { anchors: RelationSystem["anchors"] };

export function add(
  parts: Parts,
  relation: DifferenceRelation,
  origin: RowOrigin,
): void {
  parts.system.relations.push(relation);
  parts.relationOrigins.set(relation.id, origin);
}
