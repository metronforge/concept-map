import type { SourceMap } from "../../schema.js";
import { hintPaths } from "../hints.js";

/** Original occurrence identity on a responsive subset of the authored hints. */
export function originalHintPath(
  map: SourceMap & { [hintPaths]?: readonly string[] },
  index: number,
): string {
  return map[hintPaths]?.[index] ?? `layout.hints[${index}]`;
}
