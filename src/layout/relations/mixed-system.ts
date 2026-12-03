import type { RelationSystem } from "./types.js";
import type { LinearRelation } from "./linear.js";
import type { MixedResult } from "./mixed-result.js";
import { mixedInput } from "./mixed-input.js";
import { classifyMixed } from "./mixed-classify.js";

/** Solve source difference bounds and caller equalities jointly over rationals.
 * Source measurements use drawing units; caller constants and result points use
 * 1/64 ticks. No rounding is applied to rational answers. maxRows is per search,
 * as in classifyMixed; null is undecided, including budget exhaustion.
 */
export function solveMixedSystem(
  system: RelationSystem,
  rows: LinearRelation[],
  maxRows: number,
): MixedResult | null {
  const input = mixedInput(system, rows);
  return classifyMixed(input.graph, input.rows, maxRows);
}
