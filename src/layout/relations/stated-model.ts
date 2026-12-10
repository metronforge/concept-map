import type { RelationSystem } from "./types.js";
import type { AxisModel, ModelOptions, Parts } from "./stated-parts.js";
import { add } from "./stated-parts.js";
import {
  addStructure,
  addProjectedLaneConditions,
} from "./stated-structure.js";
import { axisIndex, rankAxisOf } from "./stated-types.js";
import { exactTicks, gridNearest, ticksDown, units } from "./space.js";

export type { AxisModel, ModelOptions } from "./stated-parts.js";

export const ORIGIN = "@origin";
const onGrid = (value: number) => exactTicks(value) !== undefined;
const toGrid = gridNearest;
const floorGrid = (value: number) => units(ticksDown(value));

function addAuthored(parts: Parts, o: ModelOptions): void {
  for (const row of o.authored) {
    if (row.origin.axis !== o.axis) continue;
    if (!o.engine && !o.authoredSelection && row.origin.strength !== "required")
      continue;
    if (row.kind === "difference") add(parts, row.relation, row.origin);
    else {
      parts.rows.push(row.row);
      parts.rowOrigins.push(row.origin);
      parts.rowIds.push(row.id);
    }
  }
}

function addPins(parts: Parts, o: ModelOptions): string | undefined {
  const i = axisIndex(o.axis);
  for (const pin of o.input.pins) {
    const edge = pin.at[i] - o.boxes[pin.node][i + 2] / 2;
    if (!onGrid(edge)) return `required pin ${pin.path} is off the 1/64 grid`;
    const id = `${pin.path}#${o.axis}`;
    parts.anchors.push({ id, variable: pin.node, position: edge });
    parts.relationOrigins.set(id, {
      path: pin.path,
      axis: o.axis,
      role: "pin",
      origin: "authored",
      tier: "contractual",
      strength: "required",
    });
  }
}

function addProjection(parts: Parts, o: ModelOptions): boolean {
  const rows = o.input.projected!.rows;
  if (!rows) return false;
  const occurrences = new Map();
  for (const row of rows) {
    const { origin } = row;
    if (
      origin.axis !== o.axis ||
      (origin.strength === "preferred" && !o.engine && !o.authoredSelection)
    )
      continue;
    occurrences.set(
      row.kind === "difference" ? row.relation.id : row.id,
      row.occurrence,
    );
    if (row.kind === "anchor") {
      parts.anchors.push({
        id: row.id,
        variable: row.variable,
        position: row.position,
      });
      parts.relationOrigins.set(row.id, origin);
    } else if (row.kind === "difference") {
      add(parts, row.relation, origin);
    } else {
      parts.rows.push(row.row);
      parts.rowOrigins.push(origin);
      parts.rowIds.push(row.id);
    }
  }
  parts.sourceOccurrences = occurrences;
  return true;
}

/** Engine order of boxes that overlap across this axis, never tighter than drawn. */
function addSeparations(parts: Parts, o: ModelOptions): void {
  const i = axisIndex(o.axis);
  const other = 1 - i;
  const gap =
    o.axis === rankAxisOf(o.input) ? o.input.rankGap : o.input.crossGap;
  const ids = Object.keys(o.boxes);
  for (const [n, u] of ids.entries())
    for (const v of ids.slice(n + 1)) {
      const [a, b] = [o.boxes[u], o.boxes[v]];
      const across =
        a[other] < b[other] + b[other + 2] &&
        b[other] < a[other] + a[other + 2];
      if (!across) continue;
      const [first, second] = a[i] <= b[i] ? [u, v] : [v, u];
      const drawn =
        o.boxes[second][i] - o.boxes[first][i] - o.boxes[first][i + 2];
      const id = `separation:${first}:${second}`;
      if (o.deferred.has(id)) continue;
      add(
        parts,
        {
          id,
          from: first,
          to: second,
          kind: "minimum",
          gap: Math.max(0, Math.min(gap, floorGrid(drawn))),
          size: first,
        },
        {
          path: `nodes.${second}`,
          axis: o.axis,
          role: "separation",
          origin: "engine",
          tier: "conditional",
          strength: "preferred",
        },
      );
    }
}

function addEngineAnchors(parts: Parts, o: ModelOptions): void {
  const i = axisIndex(o.axis);
  const pinned = new Set(o.input.pins.map((p) => p.node));
  for (const id of Object.keys(o.boxes)) {
    const offset = o.offsets?.get(id);
    if (pinned.has(id) || (o.released.has(id) && offset === undefined))
      continue;
    const anchor = `${offset === undefined ? "engine" : "settle"}:${id}`;
    parts.anchors.push({
      id: anchor,
      variable: id,
      position: toGrid(o.boxes[id][i]) + units(offset ?? 0),
    });
    parts.relationOrigins.set(anchor, {
      path: `nodes.${id}`,
      axis: o.axis,
      role: "separation",
      origin: "engine",
      tier: "conditional",
      strength: "preferred",
    });
  }
}

/** Build one axis: authored rows, pins, structure, then engine rows. */
export function axisModel(o: ModelOptions): AxisModel | string {
  const i = axisIndex(o.axis);
  const anchors: RelationSystem["anchors"] = [
    { id: ORIGIN, variable: ORIGIN, position: 0 },
  ];
  const parts: Parts = {
    anchors,
    system: {
      variables: [
        { id: ORIGIN, size: 0 },
        ...Object.keys(o.boxes).map((id) => ({ id, size: o.boxes[id][i + 2] })),
      ],
      anchors,
      relations: [],
    },
    rows: [],
    relationOrigins: new Map(),
    rowOrigins: [],
    rowIds: [],
  };
  if (o.input.projected) {
    if (!addProjection(parts, o)) return "the source projection closed";
    addProjectedLaneConditions(parts, o);
  } else {
    addAuthored(parts, o);
    const pinError = addPins(parts, o);
    if (pinError) return pinError;
    addStructure(parts, o);
  }
  if (o.engine) {
    addSeparations(parts, o);
    addEngineAnchors(parts, o);
  }
  const { anchors: _anchors, ...model } = parts;
  return model;
}
