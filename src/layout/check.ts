import { layoutLevel } from "../schema/level.js";
import { SourceMapSchema, ResolvedMapSchema } from "../schema.js";
import { LayoutResultSchema } from "../schema/layout.js";
import type { SourceMap, ResolvedMap } from "../schema.js";
import type { LayoutGraph, LayoutResult } from "./types.js";
function path(parts: PropertyKey[]): string {
  return parts
    .map((p, i) =>
      typeof p === "number" ? `[${p}]` : `${i ? "." : ""}${String(p)}`,
    )
    .join("");
}
export function parseMap(input: unknown): SourceMap | ResolvedMap {
  const result =
    layoutLevel(input) === "resolved"
      ? ResolvedMapSchema.safeParse(input)
      : SourceMapSchema.safeParse(input);
  if (!result.success)
    throw new Error(
      result.error.issues
        .map((i) => `${path(i.path) || "map"}: ${i.message}`)
        .join("\n"),
    );
  // The parser owns this copy. The editor hint is outside the drawing.
  delete result.data.$schema;
  return result.data;
}
function keys(actual: object, ids: string[], field: string) {
  const expected = new Set(ids);
  for (const id of ids)
    if (!Object.hasOwn(actual, id))
      throw new Error(`layout.${field}: missing id “${id}”`);
  for (const id of Object.keys(actual))
    if (!expected.has(id))
      throw new Error(`layout.${field}: unknown id “${id}”`);
}
export function checkedResult(
  input: unknown,
  graph: LayoutGraph,
): LayoutResult {
  const parsed = LayoutResultSchema.safeParse(input);
  if (!parsed.success)
    throw new Error(
      parsed.error.issues
        .map((i) => `layout.${path(i.path)}: ${i.message}`)
        .join("\n"),
    );
  const result = parsed.data;
  for (const field of ["nodes", "edges", "lanes"] as const)
    keys(
      result[field],
      graph[field].map((item) => item.id),
      field,
    );
  for (const n of graph.nodes) {
    const b = result.nodes[n.id];
    if (b[2] + 1e-6 < n.width || b[3] + 1e-6 < n.height)
      throw new Error(`layout.nodes.${n.id}: box smaller than measured label`);
  }
  return result;
}
