import type { DifferenceRelation } from "../math/types.js";
import { ticksDown, units } from "../math/space.js";
import { add, type ModelOptions, type Parts } from "./stated-parts.js";
import type { RowOrigin } from "./stated-rows.js";
import { axisIndex, rankAxisOf } from "./stated-types.js";

function overhang(
  o: ModelOptions,
  from: string,
  to: string,
  i = axisIndex(o.axis),
) {
  return o.input.overhang?.(from, to, i) ?? 0;
}

/** Exact gaps and source proofs refer to the attachment rectangles.
 * The extra room between occupied edges can yield to a hard position.
 * Deferring it restores the original minimum, including any authored gap. */
export function addGap(
  parts: Parts,
  o: ModelOptions,
  row: DifferenceRelation,
  origin: RowOrigin,
  room = 0,
) {
  if (!o.engine || row.kind !== "minimum") return add(parts, row, origin);
  const extra = room + overhang(o, row.from, row.to);
  const id = origin.origin === "authored" ? `gap:${row.id}` : row.id;
  if (!extra || o.deferred.has(id)) return add(parts, row, origin);
  add(
    parts,
    { ...row, id, gap: row.gap + extra },
    {
      ...origin,
      origin: "engine",
      strength: "preferred",
      tier: "conditional",
    },
  );
}

export function overlapsAcross(o: ModelOptions, u: string, v: string) {
  const i = 1 - axisIndex(o.axis);
  const [a, b] = [o.boxes[u], o.boxes[v]];
  return (
    a[i] < b[i] + b[i + 2] + overhang(o, v, u, i) &&
    b[i] < a[i] + a[i + 2] + overhang(o, u, v, i)
  );
}

/** Keep an existing clear gap up to the axis spacing. When attachments
 * consume the whole gap, give them the same spacing as a newly ordered pair. */
export function separationGap(
  o: ModelOptions,
  first: string,
  second: string,
  keepOrder = false,
) {
  const i = axisIndex(o.axis);
  const extra = overhang(o, first, second);
  const gap =
    o.axis === rankAxisOf(o.input) ? o.input.rankGap : o.input.crossGap;
  if (!keepOrder) return gap + extra;
  const drawn = o.boxes[second][i] - o.boxes[first][i] - o.boxes[first][i + 2];
  if (extra > 0 && drawn <= extra) return gap + extra;
  return Math.max(0, Math.min(gap + extra, units(ticksDown(drawn))));
}
