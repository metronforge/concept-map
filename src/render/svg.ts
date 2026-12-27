import { arrowMarkers, renderEdges } from "./edges.js";
import { renderOutline } from "./outline.js";
import { shape, mark, rim } from "../schema/outline.js";
import { kindReferences } from "../schema/icons.js";
import { renderIcon } from "./icon.js";
import { viewport } from "../schema/viewport.js";
import { frameText, laneGeometry } from "../schema/heading-positions.js";
import { nodeText } from "../schema/node-positions.js";
import { calloutPoint } from "./positions.js";
import { jumpPaths } from "./jumps.js";
import { renderArrowLabel } from "./arrow-label.js";
import { naturalMapWidth } from "../model/labels.js";
import type { ResolvedMap } from "../schema.js";
import { derive, type Frame, type Badge } from "../frame.js";
import { initialState } from "../model/state.js";
import { calloutRows } from "../model/badge-row.js";
import { escapeHtml as esc } from "./inline.js";
import type { Moment } from "@metronforge/concept-map/timeline";
import { nodeMarks } from "../model/moment-marks.js";
import { renderDot } from "./dot.js";

export function renderBadges(badges: Badge[]): string {
  return badges
    .map(
      (b) =>
        `<g class="badge${b.current ? " cur" : ""}"><circle cx="${b.x}" cy="${b.y}" r="8"></circle><text x="${b.x}" y="${b.y + 0.5}">${b.n}</text></g>`,
    )
    .join("");
}
export function renderSvg(
  map: ResolvedMap,
  options: {
    frame?: Frame;
    moment?: Moment;
    markerId?: string;
    lineJumps?: boolean;
  } = {},
): string {
  const { moment } = options;
  if (moment && options.frame)
    throw new Error("renderSvg accepts either frame or moment");
  kindReferences(map);
  const frame = options.frame ?? derive(map, moment?.state ?? initialState),
    marker = esc(
      options.markerId ?? `map-arrow-${map.id.replaceAll(".", "-")}`,
    );
  const space = moment ? ' xmlns="http://www.w3.org/2000/svg"' : "";
  const value = moment ? '=""' : "";
  let html = `<svg${space} width="${naturalMapWidth(viewport(map.viewBox)[2])}" viewBox="${viewport(map.viewBox).join(" ")}" role="${map.edgeKinds && Object.values(map.edges).some((edge) => edge.kind) ? "group" : "img"}" aria-label="${esc(map.title)}"><defs>${arrowMarkers(map, marker)}</defs><g data-map-layers${value}>`;
  html += renderLayers(map, frame);
  html += `</g><g data-map-edges${value}>`;
  const paths = options.lineJumps === false ? undefined : jumpPaths(map);
  html += renderEdges(map, frame, marker, paths, moment);
  html += `</g><g data-map-nodes${value}>`;
  html += renderNodes(map, frame, moment);
  html += `</g><g data-map-edge-labels${value}${frame.panel.arrowLabels ? ' visibility="hidden" aria-hidden="true"' : ""}>`;
  for (const [id, e] of Object.entries(map.edges))
    if (e.label)
      html += `<text x="${e.label.at[0]}" y="${e.label.at[1]}" class="etext${frame.edgeLabels[id].revealed ? "" : " ghost"}" data-edge="${esc(id)}">${renderArrowLabel(map, id)}</text>`;
  html += `</g><g data-map-badges${value}>${renderBadges(frame.badges)}</g><g data-map-token${value}>${renderDot(moment?.dot)}</g><g data-map-callouts${value}>`;
  return html + renderCallouts(map) + `</g></svg>`;
}

function renderCallouts(map: ResolvedMap) {
  let html = "";
  const rows = calloutRows(map.callouts);
  for (const [number, ids] of Object.entries(map.callouts)) {
    const n = map.nodes[ids[0]];
    if (!n) continue;
    const [x, y] = rim(
      shape(map, n),
      n.box,
      calloutPoint(n.box, rows.get(number)),
    );
    html += `<g class="callout" data-callout="${esc(number)}"><circle cx="${x}" cy="${y}" r="8"></circle><text x="${x}" y="${y + 0.5}">${esc(number)}</text></g>`;
  }
  return html;
}

function renderLayers(map: ResolvedMap, frame: Frame): string {
  let html = "";
  for (const [id, l] of Object.entries(map.lanes)) {
    const {
      box: [x, y, w, h],
      text: [tx, ty],
    } = laneGeometry(l, map);
    html += `<g class="lane${frame.lanes[id].revealed ? "" : " ghost"}" data-lane="${esc(id)}" style="--cmap-local-color:var(--cmap-layer-${esc(l.layer)},var(--cmap-layer))"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6"></rect><text x="${tx}" y="${ty}">${esc(l.label)}</text></g>`;
  }
  for (const [id, f] of Object.entries(map.frames)) {
    const [x, y, w, h] = f.box,
      [tx, ty] = frameText(f.box);
    html += `<g class="frame${frame.frames[id].revealed ? "" : " ghost"}" data-frame="${esc(id)}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5"></rect><text x="${tx}" y="${ty}" text-anchor="end">${esc(f.label)}</text></g>`;
  }
  return html;
}

function renderNodes(map: ResolvedMap, frame: Frame, moment?: Moment) {
  let html = "";
  for (const [id, n] of Object.entries(map.nodes)) {
    const s = shape(map, n),
      f = frame.nodes[id],
      text = nodeText(map, n);
    const numbers = Object.entries(map.callouts)
      .filter(([, ids]) => ids.includes(id))
      .map(([number]) => number);
    const head = `<g class="node${n.custom ? " custom" : ""}${n.fail ? " fail" : ""}${f.revealed ? "" : " ghost"}${f.current ? " cur" : ""}${nodeMarks(moment, id)}" style="--cmap-local-color:var(--cmap-layer-${esc(n.layer)},var(--cmap-layer))" data-node="${esc(id)}"${n.kind ? ` data-kind="${esc(n.kind)}"` : ""}${numbers.length ? ` data-callout="${esc(numbers.join(" "))}"` : ""}${text.centered ? ' text-anchor="middle"' : ""}${mark(s) ? ` role="img" aria-label="${esc(f.label)}"` : ""}>${renderOutline(s, n.box)}`;
    if (mark(s)) html += head + "</g>";
    else
      html +=
        head +
        `${renderIcon(map, n.kind, text.icon)}<text x="${text.main[0]}" y="${text.main[1]}" class="${n.mono ? "mono" : ""}">${esc(f.label)}</text>${n.tag ? `<text x="${text.tag[0]}" y="${text.tag[1]}" class="tag">${esc(n.tag)}</text>` : ""}</g>`;
  }
  return html;
}
