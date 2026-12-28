import type { ResolvedMap } from "../schema.js";
import type { FlowPlan } from "./flow.js";
import type { Point } from "./path.js";
import { flowPoints } from "./flow-points.js";

/** Move the same playback phases to new geometry, retaining timing and hooks.
 * Keep even zero-length jumps: adding/removing phases would move the playhead. */
export function retargetFlow(
  plan: FlowPlan,
  map: ResolvedMap,
  scenario: number,
): FlowPlan {
  const flow = map.scenarios[scenario].flow ?? [];
  if (!flow.length) return plan;
  const segments = [...plan.segments];
  let position: Point | undefined;
  for (const [i, hop] of plan.hops.entries()) {
    const { from, to } = flowPoints(map, flow, i, position);
    if (!position) {
      position = from;
      segments[0] = { ...segments[0], type: "pause", at: position };
    }
    for (let index = hop.startSegment; index <= hop.segment; index++) {
      const segment = segments[index];
      segments[index] =
        segment.type === "pause"
          ? { ...segment, at: to }
          : {
              ...segment,
              from: segment.type === "jump" ? position : from,
              to: segment.type === "jump" ? from : to,
            };
    }
    position = to;
  }
  return { ...plan, segments };
}
