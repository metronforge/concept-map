import { measureLabel } from "./measure.js";
import type { LabelMeasurer, LabelStyle } from "./measurement.js";

/** Positioned bounds supplied by a font-table or browser adapter, in map units. */
export interface TextMeasurement {
  box: [number, number, number, number];
  fontSize: number;
  measurement: "measured" | "estimated";
  /** Boundary displacement allowance in map units. Zero is no allowance. */
  uncertainty: number;
}

/** Estimate a single SVG run from size metrics, before browser fitting.
 * Supplied metrics retain their ink offsets and allowance, but remain estimates. */
export function estimateText(
  text: string,
  style: LabelStyle,
  x: number,
  baseline: number,
  measure: LabelMeasurer = measureLabel,
): TextMeasurement {
  const collapsed = text.replace(/[\t\r\n ]+/g, " ").replace(/^ | $/g, "");
  const size = measure(collapsed, style);
  return {
    box: [
      x + (size.left ?? 0),
      baseline - (size.ascent ?? (size.height * 5) / 6),
      size.width,
      size.height,
    ],
    fontSize: style.fontSize,
    measurement: "estimated",
    uncertainty: size.uncertainty ?? 0,
  };
}
