import type { RelationSystem } from "../math/types.js";
import type { AxisModel, ModelOptions, Parts } from "./stated-parts.js";
import { add } from "./stated-parts.js";
import { addStructure } from "./stated-structure.js";
import { axisIndex, rankAxisOf } from "./stated-types.js";
import { exactTicks, gridNearest, ticksDown, units } from "../math/space.js";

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

/** One separation of an overlapping pair in the engine order, or reversed:
 * the engine order is an assumption, not a source fact. */
function addSeparation(parts: Parts, o: ModelOptions, u: string, v: string) {
  const i = axisIndex(o.axis);
  const gap =
    o.axis === rankAxisOf(o.input) ? o.input.rankGap : o.input.crossGap;
  const [engineFirst, engineSecond] =
    o.boxes[u][i] <= o.boxes[v][i] ? [u, v] : [v, u];
  const engineId = `separation:${engineFirst}:${engineSecond}`;
  if (o.deferred.has(engineId)) return;
  const reversed = o.deferred.has(`reverse:${engineId}`);
  const [first, second] = reversed
    ? [engineSecond, engineFirst]
    : [engineFirst, engineSecond];
  const drawn = reversed
    ? gap
    : o.boxes[second][i] - o.boxes[first][i] - o.boxes[first][i + 2];
  add(
    parts,
    {
      id: `separation:${first}:${second}`,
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

/** Engine order of boxes that overlap across this axis, never tighter than
 * drawn. A pair whose side the joint search chose is separated only on the
 * chosen axis, in the chosen order. */
function addSeparations(parts: Parts, o: ModelOptions): void {
  const other = 1 - axisIndex(o.axis);
  const ids = Object.keys(o.boxes);
  for (const [n, u] of ids.entries())
    for (const v of ids.slice(n + 1)) {
      const side = o.input.sides?.get([u, v].sort().join("|"));
      if (side) {
        if (side.axis === o.axis)
          addSide(parts, o, side.first, side.first === u ? v : u);
        continue;
      }
      const [a, b] = [o.boxes[u], o.boxes[v]];
      if (
        a[other] < b[other] + b[other + 2] &&
        b[other] < a[other] + a[other + 2]
      )
        addSeparation(parts, o, u, v);
    }
}

/** A chosen side is a branch of the search, not an engine assumption to
 * reverse or defer: its id keeps it out of those relaxations. */
function addSide(parts: Parts, o: ModelOptions, first: string, second: string) {
  add(
    parts,
    {
      id: `side:${first}:${second}`,
      from: first,
      to: second,
      kind: "minimum",
      gap: o.axis === rankAxisOf(o.input) ? o.input.rankGap : o.input.crossGap,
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
  addAuthored(parts, o);
  const pinError = addPins(parts, o);
  if (pinError) return pinError;
  addStructure(parts, o);
  if (o.engine) {
    addSeparations(parts, o);
    addEngineAnchors(parts, o);
  }
  const { anchors: _anchors, ...model } = parts;
  return model;
}
