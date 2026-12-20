import type { ResolvedMap, SourceMap } from "../schema.js";
import { contactInputs } from "./stages/contact-inputs.js";
import { hardReport } from "./stages/hard-check.js";
import { crossingPairs } from "./stages/contacts.js";
import type { CheckOptions } from "./stages/quality.js";

/** Sketch counts need the same hard facts and crossings as check(), without
 * the unrelated reading-direction and viewport-size summaries. */
export function sketchReport(
  source: SourceMap,
  map: ResolvedMap,
  options: CheckOptions = {},
) {
  const input = contactInputs(source, map, options);
  return {
    ...hardReport(source, map, input),
    crossings: crossingPairs(input.shapes),
  };
}
