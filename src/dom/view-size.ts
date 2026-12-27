import type { Size } from "../model/view.js";

/** The exact width, which can change by less than a pixel. */
export const outerWidth = (area: Element) => area.getBoundingClientRect().width;

export const pixels = (...values: string[]) =>
  values.reduce((sum, value) => sum + (parseFloat(value) || 0), 0);

export function drawnSize(svg: SVGSVGElement): Size | undefined {
  const css = svg.ownerDocument.defaultView!.getComputedStyle(svg);
  const width = parseFloat(css.width);
  const height = parseFloat(css.height);
  return width > 0 && height > 0 ? { width, height } : undefined;
}

/** The space for the drawing without scrollbars, so that a scrollbar cannot
 * switch the scale to and fro. A frame without a limit is as high as needed. */
export function frameSize(area: HTMLElement) {
  const css = area.ownerDocument.defaultView!.getComputedStyle(area);
  const sides = pixels(
    css.paddingLeft,
    css.paddingRight,
    css.borderLeftWidth,
    css.borderRightWidth,
  );
  const ends =
    css.boxSizing === "border-box"
      ? pixels(
          css.paddingTop,
          css.paddingBottom,
          css.borderTopWidth,
          css.borderBottomWidth,
        )
      : 0;
  // The rounded outer width can be larger than the real one.
  return {
    width: Math.max(1, area.offsetWidth - sides - 1),
    limit: css.maxHeight?.endsWith("px")
      ? Math.max(1, parseFloat(css.maxHeight) - ends)
      : Infinity,
  };
}
