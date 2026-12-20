import type { ResolvedMap, SourceMap } from "../../schema.js";
import { measureMono } from "../text-size.js";
import { drawn, TEXT } from "./drawn.js";
import type { CheckOptions } from "./quality.js";
import { judgeContacts } from "./uncertainty.js";

function option(name: string, value: number, positive: boolean): number {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0)
    if (!positive || value > 0) return value;
  throw new RangeError(
    `CheckOptions.${name} must be a finite number ${positive ? ">" : ">="} 0; got ${String(value)}`,
  );
}

/** Check thresholds: textSize in map units, margin and tolerance in em. */
export function checkThresholds(options: CheckOptions) {
  const size = option("textSize", options.textSize ?? TEXT, true);
  const margin = option("margin", options.margin ?? 0.25, false) * size;
  const tolerance = option("tolerance", options.tolerance ?? 0.1, false) * size;
  if (!Number.isFinite(margin) || !Number.isFinite(tolerance))
    throw new RangeError("CheckOptions thresholds overflow at this textSize");
  return { size, margin, tolerance };
}

/** Shapes and the contact judge shared by the full check and the label check. */
export function contactInputs(
  source: SourceMap | ResolvedMap,
  resolved: ResolvedMap,
  options: CheckOptions,
  distance?: (em: number) => number,
) {
  const { size, margin, tolerance } = checkThresholds(options);
  const input = options.measureLabel;
  const measure = !input
    ? measureMono
    : typeof input === "function"
      ? input
      : input.measure.bind(input);
  const shapes = drawn(source, resolved, size, measure);
  return {
    size,
    tolerance,
    shapes,
    judge: judgeContacts(shapes, size, margin, tolerance, distance),
  };
}
