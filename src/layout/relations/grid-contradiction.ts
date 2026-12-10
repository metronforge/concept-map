import { integerLattice } from "./integer-lattice.js";
import { checkGridContradiction } from "./check-grid-contradiction.js";
import type { IntegerLatticeResult } from "./integer-lattice.js";
import type { LinearRelation } from "../math/linear.js";

export type GridContradiction = Extract<
  IntegerLatticeResult,
  { status: "gridContradictory" }
>;

/** A lattice refusal becomes a conclusion only after checking source rows. */
export function gridContradiction(
  variables: readonly string[],
  rows: readonly LinearRelation[],
): GridContradiction | null {
  const result = integerLattice(variables, rows);
  return result.status === "gridContradictory" &&
    checkGridContradiction(variables, rows, result.proof)
    ? result
    : null;
}
