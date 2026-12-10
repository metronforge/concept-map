import type { SourceMap } from "../../schema.js";
import { EMPTY_LANE_EXTENT } from "../lane-policy.js";
import type { LayoutBox, LayoutResult } from "../types.js";

interface Lane {
  readonly box: LayoutBox;
  members: number;
}

function inside(node: LayoutBox, lane: LayoutBox) {
  return ([0, 1] as const).every(
    (axis) =>
      node[axis] >= lane[axis] &&
      node[axis] + node[axis + 2] <= lane[axis] + lane[axis + 2],
  );
}

/** Applicability for unchanged drawing reuse, outside the mathematical
 * certificate. Lane boxes and padding never become source rows. */
export function compatibleDeclaredLanes(
  source: SourceMap,
  proposal: LayoutResult,
  rank: 0 | 1,
) {
  const ids = Object.keys(source.lanes);
  if (ids.length !== Object.keys(proposal.lanes).length) return false;
  if (!ids.length) return true;
  const lanes = new Map<string, Lane>();
  let end = -Infinity;
  for (const id of ids) {
    const box = proposal.lanes[id];
    if (
      !box ||
      !box.every(Number.isFinite) ||
      box[2] < 0 ||
      box[3] < 0 ||
      box[rank] < end
    )
      return false;
    end = box[rank] + box[rank + 2];
    lanes.set(id, { box, members: 0 });
  }
  for (const [id, { lane }] of Object.entries(source.nodes)) {
    if (!lane) continue;
    const band = lanes.get(lane);
    const node = proposal.nodes[id];
    if (!band || !node || !inside(node, band.box)) return false;
    band.members++;
  }
  return [...lanes.values()].every(
    ({ box, members }) => members > 0 || box[rank + 2] >= EMPTY_LANE_EXTENT,
  );
}
