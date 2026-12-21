import type { ResolvedMap, SourceMap } from "../schema.js";
import { contactInputs } from "./stages/contact-inputs.js";
import { hardReport } from "./stages/hard-check.js";
import { crossingPairs } from "./stages/contacts.js";
import type { CheckOptions } from "./stages/quality.js";

/** A detour uses the placement count and line contacts alone. */
export function checkPlacement(
  source: SourceMap,
  map: ResolvedMap,
  options: CheckOptions,
) {
  return hardReport(source, map, contactInputs(source, map, options), () => []);
}

/** Measure the same placement count as a detour, plus crossings. */
export function sketchReport(
  source: SourceMap,
  map: ResolvedMap,
  options: CheckOptions = {},
) {
  const input = contactInputs(source, map, options);
  return {
    ...hardReport(source, map, input, () => []),
    crossings: crossingPairs(input.shapes),
  };
}
