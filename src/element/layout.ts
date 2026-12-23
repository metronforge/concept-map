import { derive } from "../model/frame.js";
import type { PlayerState } from "../model/state.js";
import type { SvgDom } from "../dom/svgDom.js";
import { panelDrawing } from "../dom/narrowLayout.js";
import type { SourceMap, ResolvedMap } from "../schema.js";

export function layoutWithEngine(
  source: SourceMap,
  name: string,
  widthEm?: undefined,
  signal?: AbortSignal,
): Promise<ResolvedMap>;
export function layoutWithEngine(
  source: SourceMap,
  name: string,
  widthEm: number,
  signal?: AbortSignal,
): Promise<ResolvedMap | undefined>;
/** Only a width request uses convergence. Keep both adapters lazy. */
export async function layoutWithEngine(
  source: SourceMap,
  name: string,
  widthEm?: number,
  signal?: AbortSignal,
) {
  if (name !== "dagre" && name !== "elk")
    throw new Error(`Unknown layout "${name}"; expected "dagre" or "elk"`);
  const { layout, layoutNarrow } = await import("../layout/index.js");
  const engine =
    name === "dagre"
      ? (await import("../layout/dagre.js")).dagreEngine
      : (await import("../layout/elk.js")).elkEngine;
  return widthEm === undefined
    ? layout(source, engine, { signal })
    : layoutNarrow(source, engine, widthEm, { signal });
}

/** A panel candidate has no visible arrow text. Check the visible geometry
 * before restoring the original labels for the panel and its hidden SVG group. */
export async function panelLayout(
  source: SourceMap,
  name: string,
  widthEm: number,
  wide: ResolvedMap,
  signal?: AbortSignal,
) {
  if (!Object.values(source.edges).some((edge) => edge.label)) return;
  const stripped = structuredClone(source);
  for (const edge of Object.values(stripped.edges)) delete edge.label;
  const map = await layoutWithEngine(stripped, name, widthEm, signal);
  if (!map) return;
  const { check } = await import("../layout/index.js");
  const textSize = Math.max(10.5, map.viewBox.at(-2)! / widthEm);
  if (check(source, map, { textSize }).hard) return;
  for (const [id, edge] of Object.entries(map.edges)) {
    const label = wide.edges[id].label;
    if (label) edge.label = label;
  }
  return Object.assign(map, {
    [panelDrawing](drawing: SvgDom, state: PlayerState) {
      drawing.applyGeometry(map);
      drawing.applyFrame(
        derive(map, state, { labelsInPanel: true, textSize: drawing.textSize }),
      );
      return map;
    },
  });
}
