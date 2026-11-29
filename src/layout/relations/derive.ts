/** Check an exact linear equality for each derived position, then round its
 * rational solution to the 1/64 grid. Ties go toward minus infinity and the
 * error is at most half a tick. Derivations add no box constraints.
 */
import {
  derivedEquation,
  prepareDerivations,
  roundRatio,
} from "./derived-input.js";
import { solveLinearEqualities } from "./linear.js";
import { checkLinearEqualities } from "./check-linear.js";
import type { DerivedPosition } from "./derived-input.js";
import type { RelationPlacement } from "./result.js";

export function derivePositions(
  placements: RelationPlacement[],
  requests: DerivedPosition[],
): RelationPlacement[] {
  return prepareDerivations(placements, requests).map((input) => {
    const equation = derivedEquation(input);
    const result = solveLinearEqualities([input.id], [equation]);
    if (
      result.status !== "determined" ||
      !checkLinearEqualities([input.id], [equation], result)
    )
      throw new Error("Invalid derived equality certificate");
    const value = result.values[0];
    return {
      variable: input.id,
      position: Number(roundRatio(value.numerator, value.denominator)) / 64,
    };
  });
}
