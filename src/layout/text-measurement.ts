import { measureLabel } from "./measure.js";
import type { LabelStyle } from "./measurement.js";

/** Positioned bounds supplied by a font-table or browser adapter, in map units. */
export interface TextMeasurement {
  box: [number, number, number, number];
  fontSize: number;
  measurement: "measured" | "estimated";
  /** Boundary displacement allowance in map units. Zero is no allowance. */
  uncertainty: number;
}

/** Estimate a single SVG text run at a left anchor and baseline, before fitting. */
export function estimateText(
  text: string,
  style: LabelStyle,
  x: number,
  baseline: number,
): TextMeasurement {
  const collapsed = text.replace(/[\t\r\n ]+/g, " ").replace(/^ | $/g, "");
  const size = measureLabel(collapsed, style);
  return {
    box: [x, baseline - (size.height * 5) / 6, size.width, size.height],
    fontSize: style.fontSize,
    measurement: "estimated",
    uncertainty: 0,
  };
}
