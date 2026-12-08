import { zero } from "../relations/rational.js";
import { requireBudget, type Budget } from "./budget.js";
import { gridArithmetic, gridStorage } from "./grid-arithmetic.js";
import { array, arrayLength, field, record } from "./input.js";
import type { Occurrence } from "./formula.js";
import { applicable } from "./proof-linear.js";
import { readScalar } from "./proof-membership.js";
import { admit } from "./proof-work.js";
import { requireScope, type Scope } from "./scope.js";

/** A weighted combination of applicable equalities can exclude grid solutions
 * only when its tick coefficients are integral and its constant is not. */
export function checkGridObstruction(
  expected: Scope,
  submission: unknown,
  budget: Budget,
): boolean {
  requireScope(expected);
  requireBudget(budget);
  if (expected.domain.kind !== "grid") return false;
  const { step } = expected.domain;
  const width = expected.model.space.coordinates.length;
  admit(() => budget.checkDimension(width));
  const scratch = gridStorage(budget, BigInt(width) + 1n);
  try {
    const op = gridArithmetic(budget);
    const lhs = Array.from({ length: width }, () => zero);
    let rhs = zero;
    const terms = array(submission);
    const length = arrayLength(terms);
    for (let i = 0; i < length; i++) {
      admit(() => budget.charge({ proofSteps: 1 }));
      const term = record(field(terms, i));
      const occurrence = field(term, "occurrence") as Occurrence;
      if (
        !applicable(budget, expected, occurrence) ||
        occurrence.row.relation !== "eq"
      )
        return false;
      const weight = readScalar(budget, field(term, "weight"));
      rhs = op.sum(rhs, op.product(weight, occurrence.row.bound));
      for (const [j, value] of occurrence.row.coefficients.entries())
        lhs[j] = op.sum(lhs[j]!, op.product(op.product(weight, value), step));
    }
    return (
      rhs.denominator !== 1n && lhs.every((value) => value.denominator === 1n)
    );
  } finally {
    scratch.release();
  }
}
