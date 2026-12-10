import { add, multiply, zero } from "../math/rational.js";
import { integer } from "../math/linear.js";
import type { Rational } from "../math/rational.js";
import type { LinearRelation } from "../math/linear.js";

/** Check only the original equalities, never a solver transform or lattice.
 * Integral yᵀA and nonintegral yᵀb exclude every integer solution. */
export function checkGridContradiction(
  variables: readonly string[],
  rows: readonly LinearRelation[],
  proof: readonly Rational[],
): boolean {
  try {
    if (!Array.isArray(proof) || proof.length !== rows.length) return false;
    const index = new Map(variables.map((v, i) => [v, i]));
    if (index.size !== variables.length) return false;
    const left = variables.map(() => zero);
    let right = zero;
    for (let i = 0; i < rows.length; i++) {
      const weight = proof[i];
      if (
        !weight ||
        typeof weight.numerator !== "bigint" ||
        typeof weight.denominator !== "bigint" ||
        weight.denominator <= 0n
      )
        return false;
      right = add(right, multiply(weight, integer(rows[i].constant)));
      for (const term of rows[i].terms) {
        const column = index.get(term.variable);
        if (column === undefined) return false;
        left[column] = add(
          left[column],
          multiply(weight, integer(term.coefficient)),
        );
      }
    }
    return left.every((v) => v.denominator === 1n) && right.denominator !== 1n;
  } catch {
    return false;
  }
}
