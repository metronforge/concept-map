import { arrowheadSize } from "../schema/arrowhead.js";
import type { ResolvedMap } from "../schema.js";
import type { Frame } from "../frame.js";
import { escapeHtml as esc } from "./inline.js";

import type { Moment } from "../model/moment.js";
import { edgeTrail } from "../model/moment-marks.js";

export function edgeColor(id: string, fallback: string) {
  return esc(`var(--cmap-edge-kind-${id},${fallback})`);
}

function marker(id: string, refX: number, fill: string, attrs = "") {
  const size = arrowheadSize;
  const half = size / 2;
  return `<marker id="${id}" viewBox="0 0 ${size} ${size}" refX="${refX}" refY="${half}" markerWidth="${size}" markerHeight="${size}" markerUnits="userSpaceOnUse" orient="auto-start-reverse"${attrs}><path d="M0,0 L${size},${half} L0,${size} z" fill="${fill}"></path></marker>`;
}

function kindMarker(base: string, kind: string) {
  return `${base}-kind-${esc(kind)}`;
}

export function usedKinds(map: ResolvedMap) {
  const used = new Set(Object.values(map.edges).map((edge) => edge.kind));
  return Object.entries(map.edgeKinds ?? {}).filter(([id]) => used.has(id));
}

export function arrowMarkers(map: ResolvedMap, base: string) {
  const refX = Object.values(map.kinds ?? {}).some((k) => k.shape)
    ? arrowheadSize
    : arrowheadSize - 1;
  let html = marker(base, refX, "var(--cmap-muted-fg)");
  if (map.edgeKinds) {
    for (const [kind, row] of usedKinds(map)) {
      if (row.color)
        html += marker(
          kindMarker(base, kind),
          refX,
          edgeColor(kind, row.color),
          ` data-kind="${esc(kind)}"`,
        );
    }
  }
  return html;
}

function arrow(
  id: string,
  edge: ResolvedMap["edges"][string],
  state: Frame["edges"][string],
  kinds: ResolvedMap["edgeKinds"],
  base: string,
  path: string,
  moment?: Moment,
) {
  const kind = edge.kind;
  const row = kind === undefined ? undefined : kinds?.[kind];
  const line = row?.line ?? (edge.dashed ? "dashed" : "solid");
  const pattern =
    line === "dashed" ? " dash" : line === "dotted" ? " dotted" : "";
  const painted = row?.color && kind !== undefined;
  const attrs =
    row && kind !== undefined
      ? ` data-kind="${esc(kind)}" role="img" aria-label="${esc(row.label)}"`
      : "";
  const style = painted
    ? ` style="--cmap-edge-stroke:${edgeColor(kind, row.color!)}"`
    : "";
  const end = painted ? kindMarker(base, kind) : base;
  return `<g class="edge${pattern}${state.revealed ? "" : " ghost"}${state.current ? " cur" : ""}${edgeTrail(moment, id)}" data-edge="${esc(id)}"${attrs}${style}><path d="${esc(path)}" marker-end="url(#${end})"></path></g>`;
}

export function renderEdges(
  map: ResolvedMap,
  frame: Frame,
  marker: string,
  paths?: Record<string, string>,
  moment?: Moment,
) {
  return Object.entries(map.edges)
    .map(([id, edge]) =>
      arrow(
        id,
        edge,
        frame.edges[id],
        map.edgeKinds,
        marker,
        paths?.[id] ?? edge.path,
        moment,
      ),
    )
    .join("");
}
