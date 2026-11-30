import type { Constraint } from "../problem.js";
import type { LayoutResult } from "../types.js";
import type { channelInput } from "./channel-input.js";
import { channelPort } from "./channel-port.js";
import { channelSides } from "./channel-sides.js";

/** Update stale sides only when joint placement changes the facing direction.
 * Preserve engine offsets, already facing ports and stated side hints. */
export function turnJointPorts(
  input: NonNullable<ReturnType<typeof channelInput>>,
  original: LayoutResult,
  nodes: LayoutResult["nodes"],
  constraints: readonly Constraint[],
): void {
  for (const edge of input.edges) {
    const before = channelSides(
      original.nodes[edge.from.id],
      original.nodes[edge.to.id],
      edge.id,
      constraints,
    );
    const after = channelSides(
      nodes[edge.from.id],
      nodes[edge.to.id],
      edge.id,
      constraints,
    );
    for (const end of ["from", "to"] as const) {
      const terminal = edge[end],
        box = nodes[terminal.id];
      const external = terminal.point.some(
        (value, axis) => value < box[axis] || value > box[axis] + box[axis + 2],
      );
      if (
        !external &&
        before[end] !== after[end] &&
        !terminal.sides.includes(after[end])
      )
        edge[end] = channelPort(terminal.id, box, after[end]);
    }
  }
}
