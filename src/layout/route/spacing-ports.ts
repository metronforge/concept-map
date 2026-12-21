import type { Constraint } from "../problem.js";
import type { LayoutResult } from "../types.js";
import type { channelInput } from "./channel-input.js";

type Edge = NonNullable<ReturnType<typeof channelInput>>["edges"][number];
type Slot = { edge: Edge; end: "from" | "to"; centre: number };

/** Reassign the shared box's existing ports in final spacing order. A wide
 * box can have ports on opposite sides, so move each point with its side. */
export function orderSpacedPorts(
  edges: Edge[],
  nodes: LayoutResult["nodes"],
  constraints: Constraint[],
) {
  for (const hint of constraints) {
    if (hint.kind !== "equalSpacing") continue;
    const i = hint.axis === "x" ? 0 : 1;
    const groups = new Map<string, Slot[]>();
    for (const edge of edges) {
      for (const end of ["from", "to"] as const) {
        const peer = edge[end === "from" ? "to" : "from"].id;
        if (
          !hint.nodes.includes(peer) ||
          constraints.some(
            (c) => c.kind === "side" && c.edge === edge.id && c.end === end,
          )
        )
          continue;
        const id = edge[end].id;
        const group = groups.get(id) ?? [];
        const box = nodes[peer];
        group.push({ edge, end, centre: box[i] + box[i + 2] / 2 });
        groups.set(id, group);
      }
    }
    for (const group of groups.values()) {
      const ports = group
        .map(({ edge, end }) => edge[end])
        .sort((a, b) => a.point[i] - b.point[i]);
      group
        .sort((a, b) => a.centre - b.centre)
        .forEach(({ edge, end }, j) => {
          edge[end] = ports[j];
        });
    }
  }
}
