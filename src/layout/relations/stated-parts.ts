import type { RelationSystem, DifferenceRelation } from "../math/types.js";
import type { Axis, RowOrigin, StatedRow } from "./stated-rows.js";
import type { AxisModel, Box, StatedInput } from "./stated-types.js";

export type { AxisModel } from "./stated-types.js";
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
  authoredSelection?: true;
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
