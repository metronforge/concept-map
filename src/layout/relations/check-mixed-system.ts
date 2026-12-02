import type { RelationSystem } from "./types.js";
import type { LinearRelation } from "./linear.js";
import type { MixedResult } from "./mixed-result.js";
import { mixedInput } from "./mixed-input.js";
import { checkMixedResult } from "./check-mixed-result.js";

/** Reconstruct source rows and check the proof without invoking the solver. */
export function checkMixedSystem(
  system: RelationSystem,
  rows: LinearRelation[],
  result: MixedResult,
): boolean {
  try {
    const input = mixedInput(system, rows);
    return checkMixedResult(input.graph, input.rows, result);
  } catch {
    return false;
  }
}
