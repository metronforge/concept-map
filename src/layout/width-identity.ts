import type { ResolvedMap } from "../schema.js";
import type { Measurer } from "./ports.js";
import { fontTableMeasurer } from "./measure.js";
import { atWidth } from "./width.js";

const widths = new WeakMap<Measurer, number>();

/** Identify only deterministic font-table width passes issued by layout. */
export function measurementWidth(measurer: Measurer) {
  return widths.get(measurer);
}

export function atMeasuredWidth(
  measurer: Measurer,
  map: ResolvedMap,
  widthEm: number,
): Measurer {
  const wrapped = Object.freeze(atWidth(measurer, map, widthEm));
  if (measurer === fontTableMeasurer) widths.set(wrapped, widthEm);
  return wrapped;
}

/** A custom natural/narrow graph observation crosses only this lazy boundary. */
export async function observeSource() {
  return (await import("./shadow/observed-measurement.js")).observeLiveSource();
}
