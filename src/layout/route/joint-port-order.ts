import type { LayoutResult } from "../types.js";
import type { channelInput } from "./channel-input.js";

type Input = NonNullable<ReturnType<typeof channelInput>>;
type Port = Input["edges"][number]["from"];
type Slot = {
  port: Port;
  axis: number;
  target: number;
  distance: number;
  end: "from" | "to";
  opposite: number;
};

function portGroups(input: Input, nodes: LayoutResult["nodes"]) {
  const groups = new Map<string, Slot[]>();
  for (const edge of input.edges) {
    for (const [end, other] of [
      ["from", "to"],
      ["to", "from"],
    ] as const) {
      const port = edge[end],
        box = nodes[port.id];
      // Corners and external offsets retain their engine attachment.
      if (
        port.sides.length !== 1 ||
        port.point.some(
          (v, axis) => v < box[axis] || v > box[axis] + box[axis + 2],
        )
      )
        continue;
      const axis = ["top", "bottom"].includes(port.sides[0]) ? 0 : 1;
      const target = nodes[edge[other].id];
      const key = JSON.stringify([port.id, port.sides[0]]);
      const group = groups.get(key) ?? [];
      group.push({
        port,
        axis,
        end,
        opposite: edge[other].point[axis],
        target: target[axis] + target[axis + 2] / 2,
        distance: Math.abs(
          target[1 - axis] +
            target[3 - axis] / 2 -
            box[1 - axis] -
            box[3 - axis] / 2,
        ),
      });
      groups.set(key, group);
    }
  }
  return groups.values();
}

/** A centre slot can serve the nearer branch of a pure fan. Mixed traffic or
 * opposite terminals across the centre retain their engine slot order. */
function outsideDirection(group: Slot[], slots: number[], target: number) {
  const direction = slots[0] >= target ? 1 : slots.at(-1)! <= target ? -1 : 0;
  if (!slots.includes(target)) return direction;
  return group.every(
    (slot) =>
      slot.end === group[0].end && (slot.opposite - target) * direction >= 0,
  )
    ? direction
    : 0;
}

/** For aligned targets, a farther route uses the outside attachment. Centre
 * slots need compatible pure fans; straddled slots and diagonal targets keep order. */
function orderAlignedTargets(
  group: Slot[],
  slots: number[],
  nodes: LayoutResult["nodes"],
) {
  const { axis, port } = group[0];
  const box = nodes[port.id];
  for (let start = 0; start < group.length;) {
    let end = start + 1;
    const target = group[start].target;
    while (end < group.length && group[end].target === target) end++;
    if (target >= box[axis] && target <= box[axis] + box[axis + 2]) {
      const tied = group.slice(start, end);
      const direction = outsideDirection(tied, slots.slice(start, end), target);
      tied.sort(
        (a, b) =>
          (a.distance - b.distance) * direction ||
          a.port.point[axis] - b.port.point[axis],
      );
      group.splice(start, end - start, ...tied);
    }
    start = end;
  }
}

/** Permute existing side slots toward moved targets before routing once.
 * Aligned targets sharing a centre use outside slots for farther routes;
 * otherwise equal targets retain their order. No new attachments are added. */
export function orderJointPorts(
  input: Input,
  nodes: LayoutResult["nodes"],
): void {
  for (const group of portGroups(input, nodes)) {
    const axis = group[0].axis;
    const slots = group
      .map(({ port }) => port.point[axis])
      .sort((a, b) => a - b);
    group.sort(
      (a, b) => a.target - b.target || a.port.point[axis] - b.port.point[axis],
    );
    orderAlignedTargets(group, slots, nodes);
    group.forEach(({ port }, i) => {
      port.point[axis] = slots[i];
    });
  }
}
