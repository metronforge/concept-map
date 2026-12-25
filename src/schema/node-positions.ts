import type { ResolvedMap, SourceMap } from "../schema.js";
import { iconBox, iconSpace } from "./viewport.js";
/** Shared by SVG output, live drawing updates and positioned text measurements. */
export function nodeText(
  map: Pick<SourceMap, "kinds">,
  node: ResolvedMap["nodes"][string],
) {
  const [, y, , h] = node.box;
  const icon = iconBox(node.box),
    slot = iconSpace(map, node),
    start = icon[0] + slot,
    offset = slot && node.tag ? Math.max(0, (h - 42) / 2) : 0;
  return {
    icon,
    main: [start, y + (node.tag ? 17 + offset : h / 2 + 4.5)],
    tag: [start, y + 32 + offset],
  };
}
