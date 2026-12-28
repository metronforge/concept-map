import { shape, outline } from "./outline.js";
import type { ResolvedMap, SourceMap } from "../schema.js";
import { iconBox, iconSpace } from "./viewport.js";
/** Shared by SVG output, live drawing updates and positioned text measurements. */
export function nodeText(
  map: Pick<SourceMap, "kinds">,
  node: ResolvedMap["nodes"][string],
  labelSize = 12.5,
) {
  const [, y, , h] = node.box;
  const s = shape(map, node),
    slot = iconSpace(map, node),
    centered = s === "diamond" || s === "circle" || (s === "rounded" && !slot);
  const { cx, a, r } = outline(s, node.box);
  const icon = iconBox(node.box),
    start = centered
      ? cx + slot / 2
      : icon[0] + slot + (s === "rounded" ? r : 0),
    offset =
      (slot || centered || s === "rounded") && node.tag
        ? Math.max(0, (h - 42) / 2)
        : 0;
  if (s === "rounded") icon[0] += r;
  if (centered) icon[0] = cx - (s === "diamond" ? a / 2 : a) + 10;
  return {
    centered,
    icon,
    main: [
      start,
      y +
        (node.tag
          ? 17 + offset
          : h / 2 + (4.5 * Math.max(12.5, labelSize)) / 12.5),
    ],
    tag: [start, y + 32 + offset],
  };
}
