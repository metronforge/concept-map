import type { SourceMap } from "../schema.js";

/** Default authored relation spacing along and across the rank direction. */
export function axisGap(
  source: Pick<SourceMap, "direction">,
  axis: "x" | "y",
): number {
  return axis === (source.direction === "right" ? "x" : "y") ? 64 : 32;
}
