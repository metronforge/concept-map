import type { ResolvedMap } from "../schema.js";
import { icons } from "../schema/icons.js";
import { escapeHtml as esc } from "./inline.js";

export function iconTransform([x, y, size]: number[]) {
  return `translate(${x} ${y}) scale(${size / 24})`;
}

export function renderIcon(
  map: ResolvedMap,
  id: string | undefined,
  box: number[],
) {
  const row = id && map.kinds?.[id];
  if (!row || !row.icon) return "";
  const path = map.icons?.[row.icon]?.path ?? icons[row.icon];
  const stroke = `var(--cmap-kind-${id},${row.color ?? "var(--cmap-local-color)"})`;
  return `<g class="kind-icon" role="img" aria-label="${esc(row.label)}" transform="${iconTransform(box)}" fill="none" stroke="${esc(stroke)}" stroke-linecap="round" stroke-linejoin="round"><path d="${esc(path)}"></path></g>`;
}
