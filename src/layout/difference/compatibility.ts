import type { LayoutBox, LayoutResult } from "../types.js";
import type { MeasuredRevision } from "../shadow/snapshot.js";
import { exactTicks, gridNearest } from "../relations/space.js";

type Boxes = LayoutResult["nodes"];
type Axis = 0 | 1;

export function pointBoxes(
  measurement: MeasuredRevision,
  point: readonly { numerator: bigint; denominator: bigint }[],
): Boxes | undefined {
  if (point.length !== 2 * measurement.nodes.length) return undefined;
  const nodes: [string, LayoutBox][] = [];
  for (const [i, { id, attachment }] of measurement.nodes.entries()) {
    const coordinate = (axis: Axis) => {
      const value = point[2 * i + axis]!;
      if (value.denominator !== 1n) return undefined;
      const units = Number(value.numerator) / 64;
      return Math.abs(units) < 2 ** 24 && exactTicks(units) === value.numerator
        ? units
        : undefined;
    };
    const x = coordinate(0),
      y = coordinate(1);
    if (x === undefined || y === undefined) return undefined;
    nodes.push([id, [x, y, ...attachment]]);
  }
  return Object.fromEntries(nodes);
}

function overlaps(a: LayoutBox, b: LayoutBox, axis: Axis) {
  return a[axis] < b[axis] + b[axis + 2] && b[axis] < a[axis] + a[axis + 2];
}

function compatiblePairs(
  candidate: Boxes,
  incoming: Boxes,
  axis: Axis,
  other: Axis,
  gap: number,
) {
  const ids = Object.keys(incoming);
  for (const [i, a] of ids.entries())
    for (const b of ids.slice(i + 1)) {
      if (!overlaps(incoming[a]!, incoming[b]!, other)) continue;
      const [first, second] =
        incoming[a]![axis] <= incoming[b]![axis] ? [a, b] : [b, a];
      const currentGap =
        incoming[second]![axis] -
        incoming[first]![axis] -
        incoming[first]![axis + 2]!;
      const proposedGap =
        candidate[second]![axis] -
        candidate[first]![axis] -
        candidate[first]![axis + 2]!;
      if (proposedGap < Math.max(0, Math.min(gap, currentGap))) return false;
    }
  return true;
}

/** Treat engine positions only as a public-compatibility guard. This checks
 * the no-retry legacy order on both axes without adding a source premise. */
export function compatibleProposal(
  candidate: Boxes,
  original: LayoutResult,
  rank: Axis,
): boolean {
  const originalIds = Object.keys(original.nodes);
  if (Object.keys(candidate).length !== originalIds.length) return false;
  const incoming: [string, LayoutBox][] = [];
  for (const [id, box] of Object.entries(original.nodes)) {
    const next = candidate[id];
    if (
      !next ||
      next[2] !== box[2] ||
      next[3] !== box[3] ||
      Math.max(box[2], box[3]) >= 2 ** 24
    )
      return false;
    const x = gridNearest(box[0]),
      y = gridNearest(box[1]);
    // Keep integer conversion and all subsequent geometry differences exact.
    if (Math.abs(x) >= 2 ** 24 || Math.abs(y) >= 2 ** 24) return false;
    incoming.push([id, [x, y, box[2], box[3]]]);
  }
  const other = rank === 0 ? 1 : 0;
  if (
    !compatiblePairs(candidate, Object.fromEntries(incoming), rank, other, 64)
  )
    return false;
  for (const [id, box] of incoming) box[rank] = candidate[id]![rank];
  return compatiblePairs(
    candidate,
    Object.fromEntries(incoming),
    other,
    rank,
    32,
  );
}
