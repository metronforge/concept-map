import type { Moment } from "../model/moment.js";

export function renderDot(dot?: Moment["dot"]) {
  const circle = (name: string, radius: number) =>
    `<circle r="${radius}" class="${name}${dot?.fail ? " fail" : ""}"${dot ? ` cx="${dot.x}" cy="${dot.y}" visibility="visible"` : ' visibility="hidden"'}></circle>`;
  return `<g data-map-token>${circle("token-glow", 11)}${circle("token", 6)}</g>`;
}
