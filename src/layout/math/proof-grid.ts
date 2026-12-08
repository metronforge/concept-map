import { multiply } from "../relations/rational.js";
import type { Budget } from "./budget.js";
import type { Occurrence } from "./formula.js";
import { field, record } from "./input.js";
import { applicable } from "./proof-linear.js";
import { readScalar } from "./proof-membership.js";
import { arithmetic } from "./proof-work.js";
import type { Scope } from "./scope.js";

/** With x = step*z, an integer left side cannot equal a noninteger right side. */
export function replayGridExclusion(
  budget: Budget,
  scope: Scope,
  raw: unknown,
) {
  if (scope.domain.kind !== "grid") return false;
  const certificate = record(raw);
  const occurrence = field(certificate, "occurrence") as Occurrence;
  if (
    !applicable(budget, scope, occurrence) ||
    occurrence.row.relation !== "eq"
  )
    return false;
  const weight = readScalar(budget, field(certificate, "weight"));
  const { step } = scope.domain;
  const { row } = occurrence;
  arithmetic(budget, [weight, row.bound], 2, 0);
  if (multiply(weight, row.bound).denominator === 1n) return false;
  return row.coefficients.every((coefficient) => {
    arithmetic(budget, [weight, step, coefficient], 3, 0);
    return multiply(multiply(weight, step), coefficient).denominator === 1n;
  });
}
