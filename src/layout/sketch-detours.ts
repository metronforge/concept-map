import type { LayoutProblem } from "./problem.js";
import type { PairFact } from "./route-facts.js";
import type { Contact } from "./stages/quality.js";
import type { LayoutResult } from "./types.js";
import {
  routeBounds,
  routeLayout,
  type ChannelGraph,
} from "./route/channel-layout.js";

function cuts(contacts: Contact[], id: string) {
  return contacts.some((c) => c.band === "defect" && c.b === `line:${id}`);
}

/** When going around a box, try clearing the other obstructed tracks
 * at their existing ports too. Keep the single-arrow detour available
 * if the combined proposal costs bends or fails the same screen. */
export function* detours(
  problem: LayoutProblem,
  graph: ChannelGraph,
  placed: LayoutResult,
  boxes: Contact[],
  fixed: PairFact[],
) {
  if (!boxes.length) return;
  const attachments = fixed.flatMap(({ contact }) =>
    contact.a.startsWith("node-text:") ? [] : [contact],
  );
  const bounds = routeBounds(placed.nodes);
  for (const edge of graph.edges) {
    if (
      !cuts(boxes, edge.id) ||
      problem.constraints.some((h) => h.kind === "side" && h.edge === edge.id)
    )
      continue;
    const group = graph.edges.filter(
      (e) => e === edge || cuts(attachments, e.id),
    );
    const sets = group.length > 1 ? [group, [edge]] : [[edge]];
    for (const side of ["right", "left", "top", "bottom"] as const)
      for (const edges of sets) {
        const route = routeLayout(
          { ...graph, edges },
          placed,
          placed.nodes,
          bounds,
          { [edge.id]: { from: side, to: side } },
        );
        if (route) yield route;
      }
  }
}
