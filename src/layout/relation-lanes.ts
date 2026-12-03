import type { LayoutProblem } from "./problem.js";
import type { LayoutResult } from "./types.js";
import type { StatedInput } from "./relations/stated-solve.js";

type Box = [number, number, number, number];

/** Lanes in cross-axis order with the engine's padding around members. */
export function lanesOf(
  problem: LayoutProblem,
  result: LayoutResult,
  cross: 0 | 1,
): StatedInput["lanes"] {
  return problem.groups
    .map((lane) => {
      const nodes = problem.nodes
        .filter((n) => n.lane === lane.id)
        .map((n) => n.id);
      const box = result.lanes[lane.id];
      const starts = nodes.map((id) => result.nodes[id][cross]);
      const ends = nodes.map(
        (id) => result.nodes[id][cross] + result.nodes[id][cross + 2],
      );
      return {
        id: lane.id,
        nodes,
        start: box[cross],
        lead: nodes.length ? Math.max(0, Math.min(...starts) - box[cross]) : 0,
        trail: nodes.length
          ? Math.max(0, box[cross] + box[cross + 2] - Math.max(...ends))
          : 0,
      };
    })
    .sort((a, b) => a.start - b.start);
}

/** Lanes only grow: across to hold their members, along to a common extent. */
export function grownLanes(
  result: LayoutResult,
  lanes: StatedInput["lanes"],
  boxes: Record<string, Box>,
  cross: 0 | 1,
): LayoutResult["lanes"] {
  const rank = 1 - cross;
  const all = Object.values(boxes);
  const next: LayoutResult["lanes"] = {};
  const original = Object.values(result.lanes);
  if (!original.length) return next;
  const padStart = Math.min(...original.map((b) => b[rank]));
  const nodeStart = Math.min(...all.map((b) => b[rank]));
  const nodeEnd = Math.max(...all.map((b) => b[rank] + b[rank + 2]));
  const origStart = Math.min(...original.map((b) => b[rank]));
  const origEnd = Math.max(...original.map((b) => b[rank] + b[rank + 2]));
  const before = Math.min(...Object.values(result.nodes).map((b) => b[rank]));
  const after = Math.max(
    ...Object.values(result.nodes).map((b) => b[rank] + b[rank + 2]),
  );
  const rankStart = Math.min(origStart, nodeStart - (before - origStart));
  const rankEnd = Math.max(origEnd, nodeEnd + (origEnd - after));
  for (const lane of lanes) {
    const box = [...result.lanes[lane.id]] as Box;
    if (lane.nodes.length) {
      const start = Math.min(...lane.nodes.map((id) => boxes[id][cross]));
      const end = Math.max(
        ...lane.nodes.map((id) => boxes[id][cross] + boxes[id][cross + 2]),
      );
      const from = Math.min(box[cross], start - lane.lead);
      const to = Math.max(box[cross] + box[cross + 2], end + lane.trail);
      box[cross] = from;
      box[cross + 2] = to - from;
    }
    box[rank] = rankStart;
    box[rank + 2] = rankEnd - rankStart;
    next[lane.id] = box;
  }
  return next;
}
