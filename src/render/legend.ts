import type { ResolvedMap } from "../schema.js";
import { edgeColor, usedKinds } from "./edges.js";
import { escapeHtml as esc } from "./inline.js";
import { defaultStrings } from "./panel.js";

export function renderLegend(map: ResolvedMap, title = defaultStrings.arrows!) {
  if (!map.legend || !map.edgeKinds) return "";
  let items = "";
  for (const [id, { label, color, ...row }] of usedKinds(map)) {
    // Without a line of its own, a kind looks the way its arrows do.
    const arrows = Object.values(map.edges).filter((e) => e.kind === id);
    const line =
      row.line ?? (arrows.every((e) => e.dashed) ? "dashed" : "solid");
    const paint = color ? edgeColor(id, color) : "var(--cmap-muted-fg)";
    items += `<li data-kind="${esc(id)}"><svg aria-hidden="true" data-line="${esc(line)}" width="40" height="12" viewBox="0 0 40 12"><path d="M1 6H32" stroke="${paint}"/><path d="M32 2l8 4-8 4Z" fill="${paint}"/></svg>${esc(label)}</li>`;
  }
  return items
    ? `<ul class="legend" aria-label="${esc(title)}">${items}</ul>`
    : "";
}
