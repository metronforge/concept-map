import type { ResolvedMap } from "../schema.js";
import type { Frame } from "../frame.js";
import { escapeHtml as esc } from "./inline.js";

function color(id: string, fallback: string) {
  return esc(`var(--cmap-edge-kind-${id},${fallback})`);
}

function marker(id: string, refX: number, fill: string, attrs = "") {
  return `<marker id="${id}" viewBox="0 0 8 8" refX="${refX}" refY="4" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto-start-reverse"${attrs}><path d="M0,0 L8,4 L0,8 z" fill="${fill}"></path></marker>`;
}

function kindMarker(base: string, kind: string) {
  return `${base}-kind-${esc(kind)}`;
}

export function arrowMarkers(map: ResolvedMap, base: string) {
  const refX = Object.values(map.kinds ?? {}).some((k) => k.shape) ? 8 : 7;
  let html = marker(base, refX, "var(--cmap-muted-fg)");
  if (map.edgeKinds) {
    const used = new Set(Object.values(map.edges).map((edge) => edge.kind));
    for (const [kind, row] of Object.entries(map.edgeKinds)) {
      if (row.color && used.has(kind))
        html += marker(
          kindMarker(base, kind),
          refX,
          color(kind, row.color),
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
    ? ` style="--cmap-edge-stroke:${color(kind, row.color!)}"`
    : "";
  const end = painted ? kindMarker(base, kind) : base;
  return `<g class="edge${pattern}${state.revealed ? "" : " ghost"}${state.current ? " cur" : ""}" data-edge="${esc(id)}"${attrs}${style}><path d="${esc(path)}" marker-end="url(#${end})"></path></g>`;
}

export function renderEdges(
  map: ResolvedMap,
  frame: Frame,
  marker: string,
  paths?: Record<string, string>,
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
      ),
    )
    .join("");
}
