import type { ResolvedMap, SourceMap } from "../schema.js";
import { iconBox, iconSpace } from "./viewport.js";
/** Shared by SVG output, live drawing updates and positioned text measurements. */
export function nodeText(
  map: Pick<SourceMap, "kinds">,
  node: ResolvedMap["nodes"][string],
) {
  const [, y, , h] = node.box;
  const icon = iconBox(node.box),
    start = icon[0] + iconSpace(map, node);
  return {
    icon,
    main: [start, y + (node.tag ? 17 : h / 2 + 4.5)],
    tag: [start, y + 32],
  };
}
