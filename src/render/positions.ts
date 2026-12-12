import { viewport } from "../schema/viewport.js";
import type { ResolvedMap } from "../schema.js";
import { badgeRowPoint } from "../model/badge-row.js";
type Box = ResolvedMap["nodes"][string]["box"];

/** Text anchors shared by initial rendering and in-place geometry updates. */
export function nodeText(node: ResolvedMap["nodes"][string]) {
  const [x, y, , h] = node.box;
  return {
    main: [x + 10, y + (node.tag ? 17 : h / 2 + 4.5)],
    tag: [x + 10, y + 32],
  };
}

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

export function calloutPoint(box: Box, place = 0) {
  return badgeRowPoint(box, place, "left");
}
