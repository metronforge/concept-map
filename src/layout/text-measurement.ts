import { measureLabel } from "./measure.js";
import type { LabelMeasurer, LabelStyle } from "./measurement.js";
import { positionedText } from "./positioned-text.js";
export type { TextMeasurement } from "./positioned-text.js";

export function estimateText(
  text: string,
  style: LabelStyle,
  x: number,
  baseline: number,
  measure: LabelMeasurer = measureLabel,
) {
  return positionedText(text, style, x, baseline, measure);
}
