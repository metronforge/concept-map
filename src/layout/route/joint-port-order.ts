import type { LayoutResult } from "../types.js";
import type { channelInput } from "./channel-input.js";

type Input = NonNullable<ReturnType<typeof channelInput>>;
type Port = Input["edges"][number]["from"];
type Slot = { port: Port; axis: number; target: number };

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
      group.push({ port, axis, target: target[axis] + target[axis + 2] / 2 });
      groups.set(key, group);
    }
  }
  return groups.values();
}

/** Permute existing side slots toward moved targets before routing once.
 * Equal target centres retain their old order; no new attachments are added. */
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
    group.forEach(({ port }, i) => {
      port.point[axis] = slots[i];
    });
  }
}
