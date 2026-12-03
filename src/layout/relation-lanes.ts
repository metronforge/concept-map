import { fitEmptyLanes } from "./empty-lane-boundaries.js";
import type { LayoutProblem } from "./problem.js";
import type { LayoutResult } from "./types.js";
import type { StatedInput } from "./relations/stated-solve.js";

type Box = [number, number, number, number];

/** Lanes in order along the lane axis with the engine's padding around members. */
export function lanesOf(
  problem: LayoutProblem,
  result: LayoutResult,
  along: 0 | 1,
): StatedInput["lanes"] {
  return problem.groups
    .map((lane) => {
      const nodes = problem.nodes
        .filter((n) => n.lane === lane.id)
        .map((n) => n.id);
      const box = result.lanes[lane.id];
      const starts = nodes.map((id) => result.nodes[id][along]);
      const ends = nodes.map(
        (id) => result.nodes[id][along] + result.nodes[id][along + 2],
      );
      return {
        id: lane.id,
        nodes,
        start: box[along],
        lead: nodes.length ? Math.max(0, Math.min(...starts) - box[along]) : 0,
        trail: nodes.length
          ? Math.max(0, box[along] + box[along + 2] - Math.max(...ends))
          : 0,
      };
    })
    .sort((a, b) => a.start - b.start);
}

/** One extent across the lanes: the engine's, grown to the moved boxes with
 * the engine's margin. */
function across(
  result: LayoutResult,
  boxes: Record<string, Box>,
  axis: number,
): [number, number] {
  const span = (list: readonly (readonly number[])[]) => [
    Math.min(...list.map((b) => b[axis])),
    Math.max(...list.map((b) => b[axis] + b[axis + 2])),
  ];
  const [laneStart, laneEnd] = span(Object.values(result.lanes));
  const [before, after] = span(Object.values(result.nodes));
  const [start, end] = span(Object.values(boxes));
  return [
    Math.min(laneStart, start - (before - laneStart)),
    Math.max(laneEnd, end + (laneEnd - after)),
  ];
}

/** Trim overlapping padding at the midpoint between neighbouring members. */
function trimPadding(
  next: LayoutResult["lanes"],
  lanes: StatedInput["lanes"],
  boxes: Record<string, Box>,
  axis: 0 | 1,
): void {
  for (let k = 1; k < lanes.length; k++) {
    const [a, b] = [lanes[k - 1], lanes[k]];
    if (!a.nodes.length || !b.nodes.length) continue;
    const first = next[a.id];
    const second = next[b.id];
    if (first[axis] + first[axis + 2] <= second[axis]) continue;
    const end = Math.max(
      ...a.nodes.map((id) => boxes[id][axis] + boxes[id][axis + 2]),
    );
    const start = Math.min(...b.nodes.map((id) => boxes[id][axis]));
    const boundary = (end + start) / 2;
    first[axis + 2] = boundary - first[axis];
    second[axis + 2] += second[axis] - boundary;
    second[axis] = boundary;
  }
}

/** Lanes fit their members along the lane axis and share one extent across it. */
export function grownLanes(
  result: LayoutResult,
  lanes: StatedInput["lanes"],
  boxes: Record<string, Box>,
  along: 0 | 1,
): LayoutResult["lanes"] {
  const rank = 1 - along;
  const next: LayoutResult["lanes"] = {};
  if (!Object.keys(result.lanes).length) return next;
  const [start, end] = across(result, boxes, rank);
  for (const lane of lanes) {
    const box = [...result.lanes[lane.id]] as Box;
    if (lane.nodes.length) {
      // Prefer the engine padding, then trim it if the hard placement needs room.
      const from =
        Math.min(...lane.nodes.map((id) => boxes[id][along])) - lane.lead;
      const to =
        Math.max(
          ...lane.nodes.map((id) => boxes[id][along] + boxes[id][along + 2]),
        ) + lane.trail;
      box[along] = from;
      box[along + 2] = to - from;
    }
    box[rank] = start;
    box[rank + 2] = end - start;
    next[lane.id] = box;
  }
  trimPadding(next, lanes, boxes, along);
  fitEmptyLanes(next, lanes, boxes, along);
  return next;
}
