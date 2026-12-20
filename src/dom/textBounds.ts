import type { TextMeasurement } from "../layout/text-measurement.js";
import type { LabelSize } from "../layout/types.js";

/** Measure glyph ink, not browser-specific SVG glyph-cell bounding boxes. */
export function paintPadding(
  label: SVGTextElement,
  size: LabelSize,
  lineHeight: number,
): number {
  const css = label.ownerDocument.defaultView!.getComputedStyle(label);
  const context = label.ownerDocument.createElement("canvas").getContext("2d")!;
  // The computed `font` shorthand carries font-stretch as a keyword, which the
  // canvas takes; the computed `fontStretch` is a percentage, which it rejects.
  Object.assign(context, {
    font: css.font,
    fontKerning: css.fontKerning,
    fontVariantCaps: css.fontVariantCaps,
    letterSpacing: css.letterSpacing,
    wordSpacing: css.wordSpacing,
    direction: css.direction,
    textRendering: css.textRendering,
  });
  const lines = size.wrap?.lines ?? [label.textContent ?? ""];
  const halo =
    css.stroke === "none" ? 0 : (parseFloat(css.strokeWidth) || 0) / 2;
  return (
    halo +
    Math.max(
      0,
      ...lines.map((line, i) => {
        const ink = context.measureText(line);
        const y = (i - (lines.length - 1) / 2) * lineHeight;
        return Math.max(
          ink.actualBoundingBoxLeft,
          ink.actualBoundingBoxRight - size.width,
          ink.actualBoundingBoxAscent - y - size.ascent!,
          y + ink.actualBoundingBoxDescent + size.ascent! - size.height,
        );
      }),
    )
  );
}

/** Read fitted text in SVG map units. Call only after document.fonts.ready. */
export function measureSvgText(text: SVGTextElement): TextMeasurement {
  const { x, y, width, height } = text.getBBox();
  const fontSize = parseFloat(
    text.ownerDocument.defaultView!.getComputedStyle(text).fontSize,
  );
  return {
    box: [x, y, width, height],
    fontSize,
    measurement: "measured",
    uncertainty: fontSize / 64,
  };
}
