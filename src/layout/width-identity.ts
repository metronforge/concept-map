import type { ResolvedMap } from "../schema.js";
import type { Measurer } from "./ports.js";
import { atWidth } from "./width.js";

export function atMeasuredWidth(
  measurer: Measurer,
  map: ResolvedMap,
  widthEm: number,
): Measurer {
  return Object.freeze(atWidth(measurer, map, widthEm));
}
