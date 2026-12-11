import { EMPTY_LANE_EXTENT } from "./lane-policy.js";
import type { StatedInput } from "./relations/stated-types.js";
import type { LayoutResult } from "./types.js";

type Boxes = LayoutResult["lanes"];

/** Centre the empty block in the space between members: the policy extent
 * per lane where it fits, else an equal share of that space. */
function between(
  next: Boxes,
  lanes: StatedInput["lanes"],
  boxes: LayoutResult["nodes"],
  axis: 0 | 1,
  first: number,
  last: number,
): void {
  const left = lanes[first - 1],
    right = lanes[last];
  const end = Math.max(
    ...left.nodes.map((id) => boxes[id][axis] + boxes[id][axis + 2]),
  );
  const start = Math.min(...right.nodes.map((id) => boxes[id][axis]));
  // The room for empty lanes is not a source fact: when the members leave
  // less than the policy extent, the empty lanes share the space there is.
  const each = Math.min(
    EMPTY_LANE_EXTENT,
    Math.max(0, start - end) / (last - first),
  );
  const extent = (last - first) * each;
  const from = (end + start - extent) / 2;
  for (let k = first; k < last; k++) {
    next[lanes[k].id][axis] = from + (k - first) * each;
    next[lanes[k].id][axis + 2] = each;
  }
  const a = next[left.id],
    b = next[right.id];
  a[axis + 2] = Math.min(a[axis] + a[axis + 2], from) - a[axis];
  const to = Math.max(b[axis], from + extent);
  b[axis + 2] -= to - b[axis];
  b[axis] = to;
}

/** Outside member lanes, retain engine positions until containment needs room. */
function outside(
  next: Boxes,
  lanes: StatedInput["lanes"],
  axis: 0 | 1,
  first: number,
  last: number,
): void {
  const leading = first === 0 && last < lanes.length;
  for (let i = first; i < last; i++) {
    const k = leading ? last - 1 - i : i;
    const box = next[lanes[k].id];
    box[axis + 2] = Math.max(EMPTY_LANE_EXTENT, box[axis + 2]);
    const neighbour = lanes[k + (leading ? 1 : -1)];
    if (!neighbour) continue;
    const other = next[neighbour.id];
    box[axis] = leading
      ? Math.min(box[axis], other[axis] - box[axis + 2])
      : Math.max(box[axis], other[axis] + other[axis + 2]);
  }
}

/** Fit each consecutive empty run without moving any member boxes. */
export function fitEmptyLanes(
  next: Boxes,
  lanes: StatedInput["lanes"],
  boxes: LayoutResult["nodes"],
  axis: 0 | 1,
): void {
  for (let first = 0; first < lanes.length; first++) {
    if (lanes[first].nodes.length) continue;
    let last = first + 1;
    while (last < lanes.length && !lanes[last].nodes.length) last++;
    if (first > 0 && last < lanes.length)
      between(next, lanes, boxes, axis, first, last);
    else outside(next, lanes, axis, first, last);
    first = last - 1;
  }
}
