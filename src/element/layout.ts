import type { SourceMap, ResolvedMap } from "../schema.js";

export function layoutWithEngine(
  source: SourceMap,
  name: string,
): Promise<ResolvedMap>;
export function layoutWithEngine(
  source: SourceMap,
  name: string,
  widthEm: number,
): Promise<ResolvedMap | undefined>;
/** Only a width request uses convergence. Keep both adapters lazy. */
export async function layoutWithEngine(
  source: SourceMap,
  name: string,
  widthEm?: number,
) {
  if (name !== "dagre" && name !== "elk")
    throw new Error(`Unknown layout "${name}"; expected "dagre" or "elk"`);
  const { layout, layoutNarrow } = await import("../layout/index.js");
  const engine =
    name === "dagre"
      ? (await import("../layout/dagre.js")).dagreEngine
      : (await import("../layout/elk.js")).elkEngine;
  return widthEm === undefined
    ? layout(source, engine)
    : layoutNarrow(source, engine, widthEm);
}
