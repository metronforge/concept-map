import type { ResolvedMap } from "../schema.js";
import { icons } from "../schema/icons.js";
import { escapeHtml as esc } from "./inline.js";

export function renderIcon(
  map: ResolvedMap,
  id: string | undefined,
  [x, y, size]: number[],
) {
  const row = id && map.kinds?.[id];
  if (!row || !row.icon) return "";
  const path = map.icons?.[row.icon]?.path ?? icons[row.icon];
  const stroke = `var(--cmap-kind-${id},${row.color ?? "var(--cmap-local-color)"})`;
  return `<svg class="kind-icon" x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 24 24" role="img" aria-label="${esc(row.label)}" fill="none" stroke="${esc(stroke)}" stroke-linecap="round" stroke-linejoin="round"><path d="${esc(path)}"></path></svg>`;
}
