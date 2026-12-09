import { requireBudget, type Budget, type StorageLease } from "./budget.js";
import { field, record } from "./input.js";
import {
  expectProof,
  requireExpectation,
  type ExpectedProof,
} from "./proof-context.js";
import { createClaimIssuer } from "./proof-issuer.js";
import { replayMembership } from "./proof-membership.js";
import type {
  CheckedClaim,
  Evidence,
  Retain,
  Verdict,
} from "./proof-receipt.js";
import { replay } from "./proof-replay.js";
import { admit, replayStop } from "./proof-work.js";
import { retainedBranchSlots } from "./scope.js";

export type { CheckedClaim, Verdict } from "./proof-receipt.js";

const issuer = createClaimIssuer();
export const claimEvidenceState = issuer.state;

export function inspectClaim(claim: CheckedClaim): Evidence | undefined {
  const state = claimEvidenceState(claim);
  return state?.kind === "live" ? state.evidence : undefined;
}

function capture(
  expected: ExpectedProof,
  budget: Budget,
  check: (retain: Retain) => Evidence | undefined,
): Verdict {
  const leases: StorageLease[] = [];
  const dispose = () => {
    for (const lease of leases) lease.release();
    leases.length = 0;
  };
  let checked = false;
  try {
    const retain: Retain = (slots) => {
      const lease = admit(() => budget.allocate(slots));
      leases.push(lease);
      return lease;
    };
    const owner = retain(1);
    const slots = retainedBranchSlots(expected.scope);
    if (slots > 0) retain(slots);
    const evidence = check(retain);
    if (!evidence) return { kind: "rejected" };
    admit(() => budget.checkpoint());
    const claim = issuer.issue(expected, owner, evidence, dispose);
    checked = true;
    return { kind: "checked", claim };
  } finally {
    if (!checked) dispose();
  }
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
    return { kind: "unresolved", reason: "execution-error" };
  }
}

function gridOnly(
  expected: ExpectedProof,
  proof: object,
  budget: Budget,
): Verdict {
  const { scope } = expected;
  const excluded = expectProof(scope, "empty");
  const grid = capture(excluded, budget, (retain) =>
    replay(budget, excluded, proof, "grid-divisibility", retain),
  );
  if (grid.kind !== "checked") return grid;
  const relaxed = expectProof(scope, "rational-nonempty");
  let compoundSlot: StorageLease | undefined;
  const rational = decide(() =>
    capture(relaxed, budget, (retain) => {
      compoundSlot = retain(1);
      return replayMembership(
        budget,
        scope,
        field(proof, "rationalPoint"),
        retain,
        true,
      );
    }),
  );
  if (rational.kind === "checked")
    return compound(expected, compoundSlot!, grid.claim, rational.claim);
  const state = claimEvidenceState(grid.claim)!;
  if (state.kind === "live")
    return {
      ...rational,
      partial: { kind: "live", claim: grid.claim },
      unfinished: expected,
    };
  return {
    ...rational,
    partial: { kind: "historical", expected: excluded, evidence: state.reason },
    unfinished: expected,
  };
}

function compound(
  expected: ExpectedProof,
  slot: StorageLease,
  grid: CheckedClaim,
  rational: CheckedClaim,
): Verdict {
  const exclusion = Object.freeze({
    expected: grid.expected,
    evidence: inspectClaim(grid)!,
  });
  const member = Object.freeze({
    expected: rational.expected,
    evidence: inspectClaim(rational)!,
  });
  const evidence = Object.freeze({
    kind: "grid-only",
    exclusion,
    rational: member,
  } as const);
  return {
    kind: "checked",
    claim: issuer.issue(expected, slot, evidence, () => {
      grid.release();
      rational.release();
    }),
  };
}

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
    const rule = field(proof, "rule");
    if (
      rule !== "membership" &&
      rule !== "linear" &&
      rule !== "cover" &&
      rule !== "logical" &&
      rule !== "grid-divisibility"
    )
      return { kind: "unresolved", reason: "unsupported" };
    if (expected.proposition === "grid-only")
      return rule === "grid-divisibility"
        ? gridOnly(expected, proof, budget)
        : { kind: "rejected" };
    return capture(expected, budget, (retain) =>
      replay(budget, expected, proof, rule, retain),
    );
  });
}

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
      !inspectClaim(claim) ||
      claim.expected.scope !== expected.scope ||
      claim.expected.proposition !== expected.proposition
    )
      return { kind: "rejected" };
    return { kind: "checked", claim };
  });
}
