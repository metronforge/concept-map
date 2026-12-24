import { viewport } from "../schema/viewport.js";
import type { ResolvedMap } from "../schema.js";
import type { Measurer } from "./ports.js";

/** Per-pass scale travels with the measurer, including through refinement. */
export const labelSize = Symbol("drawing label size");
type Sized = Measurer & { readonly [labelSize]?: number };

export function drawingSize(measurer: Sized) {
  return measurer[labelSize] ?? 10.5;
}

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
): Sized {
  const base =
    widthEm === undefined
      ? 10.5
      : Math.max(10.5, viewport(map.viewBox)[2] / widthEm);
  const scale = base / 10.5;
  return {
    name: measurer.name,
    [labelSize]: base,
    measure: (text, style) =>
      measurer.measure(text, {
        ...style,
        // Avoid a divide/multiply round trip for arrow labels.
        fontSize: style.fontSize === 10.5 ? base : style.fontSize * scale,
      }),
  };
}
