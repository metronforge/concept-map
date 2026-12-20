import type { ResolvedMap } from "../schema.js";
import { viewport } from "./viewport.js";

type Box = ResolvedMap["nodes"][string]["box"];

export function laneGeometry(
  lane: ResolvedMap["lanes"][string],
  map: Pick<ResolvedMap, "direction" | "viewBox">,
) {
  const [left, , width] = viewport(map.viewBox);
  return {
    box: [lane.x ?? left + 6, lane.y, lane.w ?? width - 12, lane.h],
    text: [
      map.direction === "right" ? (lane.x ?? left + 6) + 10 : left + 16,
      lane.y + 16,
    ],
  };
}

export function frameText([x, y, w]: Box) {
  return [x + w - 8, y + 16];
}
