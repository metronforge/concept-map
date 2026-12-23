import { viewport } from "../schema/viewport.js";
import type { ResolvedMap } from "../schema.js";
import type { Measurer } from "./ports.js";

export function needsWidthPass(map: ResolvedMap, widthEm?: number): boolean {
  return widthEm !== undefined && viewport(map.viewBox)[2] / widthEm > 10.5;
}

/** Scale all text in proportion to the 10.5-unit arrow label, as in CSS.
 * The first engine pass supplies a size for reserving space in the second.
 * Final annotation refinement uses that second drawing's actual width;
 * do not iterate engines indefinitely when a graph cannot fit. */
export function atWidth(
  measurer: Measurer,
  map: ResolvedMap,
  widthEm?: number,
): Measurer {
  const base =
    widthEm === undefined
      ? 10.5
      : Math.max(10.5, viewport(map.viewBox)[2] / widthEm);
  const scale = base / 10.5;
  return {
    name: measurer.name,
    measure: (text, style) =>
      measurer.measure(text, {
        ...style,
        // Avoid a divide/multiply round trip for arrow labels.
        fontSize: style.fontSize === 10.5 ? base : style.fontSize * scale,
      }),
  };
}
