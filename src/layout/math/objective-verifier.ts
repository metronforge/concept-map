import { add, multiply, negate, type Rational } from "../relations/rational.js";
import { requireBudget, type Budget } from "./budget.js";
import { field, record } from "./input.js";
import { requireMinimum, type AffineMinimum } from "./objective-context.js";
import {
  createObjectiveIssuer,
  objectiveDecision,
  type ObjectiveClaim,
} from "./objective-receipt.js";
import { expectProof, type ExpectedProof } from "./proof-context.js";
import { replayCombination } from "./proof-linear.js";
import { readScalar } from "./proof-membership.js";
import type { CheckedClaim, Verdict } from "./proof-receipt.js";
import { claimEvidenceState, inspectClaim, verify } from "./proof.js";
import { admit, arithmetic } from "./proof-work.js";
import type { ExactVector } from "./values.js";

const issuer = createObjectiveIssuer();
export const inspectObjectiveClaim = issuer.inspect;

function validate(expected: AffineMinimum, budget: Budget): boolean {
  requireMinimum(expected);
  requireBudget(budget);
  return expected.scope.domain.kind === "rational";
}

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
export function verifyObjectiveLower(
  expected: AffineMinimum,
  submission: unknown,
  budget: Budget,
) {
  if (!validate(expected, budget))
    return { kind: "unresolved", reason: "unsupported" } as const;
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
      return evidence && Object.freeze({ value: lower, proof: evidence });
    });
  });
}

function evaluate(budget: Budget, expected: AffineMinimum, point: ExactVector) {
  let score = expected.offset;
  for (const [axis, coefficient] of expected.coefficients.entries()) {
    const cell = point[axis]!;
    arithmetic(budget, [score, coefficient, cell], 3, 1);
    score = add(score, multiply(coefficient, cell));
  }
  return Object.freeze(score);
}

function equal(a: Rational, b: Rational) {
  return a.numerator === b.numerator && a.denominator === b.denominator;
}

type Membership =
  | Verdict
  | {
      readonly kind: "historical";
      readonly expected: ExpectedProof;
      readonly evidence: "budget-closed" | "released";
    };

function retainedMembership(
  member: Verdict | undefined,
): Membership | undefined {
  if (member?.kind !== "checked") return member;
  const state = claimEvidenceState(member.claim);
  if (state?.kind !== "unavailable") return member;
  return {
    kind: "historical",
    expected: member.claim.expected,
    evidence: state.reason,
  };
}

/** Score verification is independent of membership. Keep an established member
 * when a forged score is rejected or later resource admission cannot finish. */
export function verifyObjectivePoint(
  expected: AffineMinimum,
  submission: unknown,
  budget: Budget,
) {
  if (!validate(expected, budget))
    return { score: { kind: "unresolved", reason: "unsupported" } } as const;
  let membership: Verdict | undefined;
  const score = objectiveDecision(() => {
    admit(() => budget.charge({ proofSteps: 1, admissionSteps: 1 }));
    const proof = record(submission);
    if (field(proof, "expected") !== expected) return { kind: "rejected" };
    membership = verify(
      expectProof(expected.scope, "nonempty"),
      {
        scope: expected.scope,
        rule: "membership",
        point: field(proof, "point"),
      },
      budget,
    );
    if (membership.kind !== "checked") return membership;
    return checkScore(budget, expected, proof, membership.claim);
  });
  return { membership: retainedMembership(membership), score };
}

function checkScore(
  budget: Budget,
  expected: AffineMinimum,
  proof: object,
  member: CheckedClaim,
) {
  return issuer.capture(budget, expected, "score", (retain) => {
    const evidence = inspectClaim(member);
    if (evidence?.kind !== "member") return undefined;
    retain(evidence.point.length + 1);
    const value = evaluate(budget, expected, evidence.point);
    if (!equal(value, readScalar(budget, field(proof, "score"))))
      return undefined;
    admit(() => budget.checkpoint());
    return Object.freeze({ value, point: evidence.point });
  });
}

/** An exact attaining point proves no uniqueness or tie-policy property. */
export function verifyObjectiveAttainment(
  expected: AffineMinimum,
  score: ObjectiveClaim,
  lower: ObjectiveClaim,
  budget: Budget,
) {
  if (!validate(expected, budget))
    return { kind: "unresolved", reason: "unsupported" } as const;
  return objectiveDecision(() => {
    admit(() => budget.charge({ proofSteps: 1, admissionSteps: 1 }));
    return issuer.capture(budget, expected, "attainment", (retain) => {
      retain(expected.coefficients.length + 1);
      const primal = issuer.inspect(score);
      const dual = issuer.inspect(lower);
      if (
        !primal?.point ||
        !dual ||
        score.kind !== "score" ||
        lower.kind !== "lower" ||
        score.expected !== expected ||
        lower.expected !== expected ||
        !equal(primal.value, dual.value)
      )
        return undefined;
      return Object.freeze({ value: primal.value, point: primal.point });
    });
  });
}
