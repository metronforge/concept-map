import { replayGridExclusion } from "./proof-grid.js";
import { requireBudget, type Budget } from "./budget.js";
import { field, record } from "./input.js";
import { requireExpectation, type ExpectedProof } from "./proof-context.js";
import { replayCover } from "./proof-cover.js";
import { replayLinear } from "./proof-linear.js";
import { replayMembership } from "./proof-membership.js";
import { admit, replayStop } from "./proof-work.js";
import type { Resource } from "./resource-values.js";

export interface CheckedClaim {
  readonly expected: ExpectedProof;
}

export type Verdict =
  | Readonly<{ kind: "checked"; claim: CheckedClaim }>
  | Readonly<{ kind: "rejected" }>
  | Readonly<{
      kind: "unresolved";
      reason: "unsupported" | "cancelled" | "closed" | "execution-error";
    }>
  | Readonly<{ kind: "unresolved"; reason: "exhausted"; resource: Resource }>;

const issued = new WeakSet<CheckedClaim>();

function issue(expected: ExpectedProof): Verdict {
  const claim = Object.freeze({ expected });
  issued.add(claim);
  return { kind: "checked", claim };
}

function decide(run: () => Verdict): Verdict {
  try {
    return run();
  } catch (error) {
    const status = replayStop(error);
    if (status) {
      return status.kind === "exhausted"
        ? { kind: "unresolved", reason: status.kind, resource: status.resource }
        : { kind: "unresolved", reason: status.kind };
    }
    if (error instanceof TypeError || error instanceof RangeError)
      return { kind: "rejected" };
    throw error;
  }
}

function replay(
  budget: Budget,
  expected: ExpectedProof,
  proof: object,
): boolean | undefined {
  const { scope, proposition } = expected;
  switch (field(proof, "rule")) {
    case "membership":
      return (
        proposition === "nonempty" &&
        replayMembership(budget, scope, field(proof, "point"))
      );
    case "linear":
      return (
        proposition === "empty" &&
        replayLinear(budget, scope, field(proof, "terms"))
      );
    case "cover":
      return (
        proposition === "empty" &&
        replayCover(budget, scope, field(proof, "group"), field(proof, "cases"))
      );
    case "grid-divisibility":
      if (proposition !== "empty" && proposition !== "grid-only") return false;
      return (
        replayGridExclusion(budget, scope, field(proof, "certificate")) &&
        (proposition === "empty" ||
          replayMembership(budget, scope, field(proof, "rationalPoint"), true))
      );
    default:
      return undefined;
  }
}

/** Replay untrusted evidence against independently chosen, issued expectations. */
export function verify(
  expected: ExpectedProof,
  submission: unknown,
  budget: Budget,
): Verdict {
  requireExpectation(expected);
  requireBudget(budget);
  return decide(() => {
    admit(() => budget.charge({ proofSteps: 1, admissionSteps: 1 }));
    const proof = record(submission);
    if (field(proof, "scope") !== expected.scope) return { kind: "rejected" };
    const result = replay(budget, expected, proof);
    if (result === undefined)
      return { kind: "unresolved", reason: "unsupported" };
    if (!result) return { kind: "rejected" };
    admit(() => budget.checkpoint());
    return issue(expected);
  });
}

/** Opt-in admission. A receipt cannot migrate across scopes, even equal sets. */
export function admitClaim(
  expected: ExpectedProof,
  claim: CheckedClaim,
  budget: Budget,
): Verdict {
  requireExpectation(expected);
  requireBudget(budget);
  return decide(() => {
    admit(() => budget.charge({ admissionSteps: 1 }));
    if (
      !issued.has(claim) ||
      claim.expected.scope !== expected.scope ||
      claim.expected.proposition !== expected.proposition
    )
      return { kind: "rejected" };
    return { kind: "checked", claim };
  });
}
