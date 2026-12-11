import type { Occurrence } from "../math/formula.js";
import { units } from "../math/space.js";
import type { LinearRelation } from "../math/linear.js";
import type { RelationSystem, DifferenceRelation } from "../math/types.js";
import type { Axis, RowOrigin, StatedRow } from "./stated-rows.js";

export type Item =
  | StatedRow
  | {
      kind: "anchor";
      origin: RowOrigin;
      id: string;
      variable: string;
      position: number;
    };
type Terms = readonly { variable: string; coefficient: number }[];
export function integer(value: Occurrence["row"]["bound"]): number {
  const number = Number(value.numerator);
  if (value.denominator !== 1n || !Number.isSafeInteger(number))
    throw new RangeError("Unsupported axis scalar");
  return number;
}

export function projectedItem(
  origin: RowOrigin,
  occurrence: Occurrence,
  terms: Terms,
): Item {
  const { row } = occurrence;
  const { role } = origin;
  const constant = integer(row.bound);
  const id =
    origin.strength === "required"
      ? occurrence.id
      : `selection:${occurrence.id}`;
  if (role === "pin" && constant % 2 === 0)
    return anchor(origin, row.relation, terms, constant);
  if (row.relation === "le" || role === "relation" || role === "same-rank")
    return difference(origin, row.relation, id, terms, constant);
  return {
    kind: "linear",
    origin,
    id,
    row: { kind: "linear", terms: [...terms], constant },
  };
}

function anchor(
  origin: RowOrigin,
  relation: "eq" | "le",
  terms: Terms,
  constant: number,
): Item {
  const { path, axis } = origin;
  const term = terms[0];
  if (relation !== "eq" || terms.length !== 1 || term?.coefficient !== 2)
    throw new RangeError("Unsupported axis pin");
  return {
    kind: "anchor",
    origin,
    id: `${path}#${axis}`,
    variable: term.variable,
    position: units(constant / 2),
  };
}

function difference(
  origin: RowOrigin,
  relation: "eq" | "le",
  id: string,
  terms: Terms,
  constant: number,
): Item {
  const { role } = origin;
  const from = terms.find(
    ({ coefficient }) => coefficient === (role === "same-rank" ? -1 : 1),
  );
  const to = terms.find(
    ({ coefficient }) => coefficient === (role === "same-rank" ? 1 : -1),
  );
  if (terms.length !== 2 || !from || !to)
    throw new TypeError("Unsupported axis difference");
  return {
    kind: "difference",
    origin,
    relation: {
      id,
      from: from.variable,
      to: to.variable,
      kind: relation === "eq" ? "equal" : "minimum",
      gap: units(role === "same-rank" ? constant : -constant),
    },
  };
}

export type SourceItem = Item & { readonly occurrence: Occurrence };
export interface AxisDestination {
  readonly anchors: RelationSystem["anchors"];
  readonly relationOrigins: Map<string, RowOrigin>;
  readonly rows: LinearRelation[];
  readonly rowOrigins: RowOrigin[];
  readonly rowIds: string[];
  sourceOccurrences?: ReadonlyMap<string, Occurrence>;
}

/** Transfer the live view's rows into one derived axis, preserving premises. */
export function appendItems(
  rows: readonly SourceItem[],
  dst: AxisDestination,
  axis: Axis,
  includePreferred: boolean,
  addRelation: (relation: DifferenceRelation, origin: RowOrigin) => void,
): void {
  const occurrences = new Map<string, Occurrence>();
  for (const row of rows) {
    const { origin } = row;
    if (
      origin.axis !== axis ||
      (origin.strength === "preferred" && !includePreferred)
    )
      continue;
    occurrences.set(
      row.kind === "difference" ? row.relation.id : row.id,
      row.occurrence,
    );
    if (row.kind === "anchor") {
      const { id, variable, position } = row;
      dst.anchors.push({ id, variable, position });
      dst.relationOrigins.set(id, origin);
    } else if (row.kind === "difference") addRelation(row.relation, origin);
    else {
      dst.rows.push(row.row);
      dst.rowOrigins.push(origin);
      dst.rowIds.push(row.id);
    }
  }
  dst.sourceOccurrences = occurrences;
}
