import type { LabelSize } from "../layout/types.js";

/** Measure glyph ink, not browser-specific SVG glyph-cell bounding boxes. */
export function paintPadding(
  label: SVGTextElement,
  size: LabelSize,
  lineHeight: number,
): number {
  const { css, context } = textContext(label);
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

/** Single-line heading ink, with advance retained for end anchoring. */
export function headingInk(label: SVGTextElement): LabelSize | undefined {
  const { css, context } = textContext(label);
  const ink = context.measureText(label.textContent ?? "");
  const height = ink.actualBoundingBoxAscent + ink.actualBoundingBoxDescent;
  if (height <= 0) return undefined;
  return {
    width: ink.actualBoundingBoxLeft + ink.actualBoundingBoxRight,
    advance: label.getComputedTextLength(),
    left: -ink.actualBoundingBoxLeft,
    height,
    ascent: ink.actualBoundingBoxAscent,
    padding: css.stroke === "none" ? 0 : (parseFloat(css.strokeWidth) || 0) / 2,
    uncertainty: parseFloat(css.fontSize) / 64,
    provenance: "measured",
  };
}

function textContext(label: SVGTextElement) {
  const css = label.ownerDocument.defaultView!.getComputedStyle(label);
  const context = label.ownerDocument.createElement("canvas").getContext("2d")!;
  Object.assign(context, {
    font: css.font,
    fontKerning: css.fontKerning,
    fontStretch: css.fontStretch,
    fontVariantCaps: css.fontVariantCaps,
    letterSpacing: css.letterSpacing,
    wordSpacing: css.wordSpacing,
    direction: css.direction,
    textRendering: css.textRendering,
  });
  return { css, context };
}
