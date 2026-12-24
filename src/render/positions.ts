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

export function calloutPoint(box: Box, place = 0, size?: number) {
  return badgeRowPoint(box, place, "left", size);
}
