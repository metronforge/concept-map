import { add, negate, type Rational } from "../relations/rational.js";
import type { Budget } from "./budget.js";
import { field, record } from "./input.js";
import type { AffineMinimum } from "./objective-context.js";
import {
  objectiveDecision,
  type createObjectiveIssuer,
} from "./objective-receipt.js";
import { replayCombination } from "./proof-linear.js";
import { readScalar } from "./proof-membership.js";
import { admit, arithmetic } from "./proof-work.js";

function boundHolds(
  budget: Budget,
  expected: AffineMinimum,
  lower: Rational,
  row: readonly Rational[],
  bound: Rational,
) {
  if (
    !row.every((term, axis) => {
      const expectedTerm = expected.coefficients[axis]!;
      arithmetic(budget, [expectedTerm], 1, 1);
      return (
        term.numerator === -expectedTerm.numerator &&
        term.denominator === expectedTerm.denominator
      );
    })
  )
    return false;
  arithmetic(budget, [expected.offset, lower], 2, 1);
  const maximum = add(expected.offset, negate(lower));
  arithmetic(budget, [bound, maximum], 2, 0);
  return (
    bound.numerator * maximum.denominator <=
    maximum.numerator * bound.denominator
  );
}

/** Replay original rows. No tableau or producer state is admitted. */
export function verifyLower(
  expected: AffineMinimum,
  submission: unknown,
  budget: Budget,
  issuer: ReturnType<typeof createObjectiveIssuer>,
) {
  return objectiveDecision(() => {
    admit(() => budget.charge({ proofSteps: 1, admissionSteps: 1 }));
    const proof = record(submission);
    if (field(proof, "expected") !== expected) return { kind: "rejected" };
    return issuer.capture(budget, expected, "lower", (retain) => {
      const lower = readScalar(budget, field(proof, "lower"));
      const evidence = replayCombination(
        budget,
        expected.scope,
        field(proof, "terms"),
        retain,
        (row, bound) => boundHolds(budget, expected, lower, row, bound),
      );
      admit(() => budget.checkpoint());
      return evidence?.kind === "linear"
        ? Object.freeze({ kind: "lower", value: lower, proof: evidence })
        : undefined;
    });
  });
}
