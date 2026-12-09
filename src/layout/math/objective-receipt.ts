import type { Budget, StorageLease } from "./budget.js";
import type { AffineMinimum } from "./objective-context.js";
import { createReceiptIssuer } from "./proof-issuer.js";
import type { ExpectedProof } from "./proof-context.js";
import type { Evidence, Retain } from "./proof-receipt.js";
import { admit, replayStop } from "./proof-work.js";
import type { Resource } from "./resource-values.js";
import { retainedBranchSlots } from "./scope.js";
import type { ExactRational, ExactVector } from "./values.js";

export type ObjectiveClaimKind = "score" | "lower" | "attainment";

export interface ObjectiveClaim {
  readonly expected: AffineMinimum;
  readonly kind: ObjectiveClaimKind;
  readonly release: () => boolean;
}

export type ObjectiveVerdict =
  | { readonly kind: "checked"; readonly claim: ObjectiveClaim }
  | { readonly kind: "rejected" }
  | {
      readonly kind: "unresolved";
      readonly reason:
        "unsupported" | "cancelled" | "closed" | "execution-error";
    }
  | {
      readonly kind: "unresolved";
      readonly reason: "exhausted";
      readonly resource: Resource;
    };

export interface ScoredPoint {
  readonly kind: "score";
  readonly value: ExactRational;
  readonly point: ExactVector;
  readonly membership: Readonly<{
    expected: ExpectedProof;
    evidence: Extract<Evidence, { kind: "member" }>;
  }>;
}

export interface LowerBound {
  readonly kind: "lower";
  readonly value: ExactRational;
  readonly proof: Extract<Evidence, { kind: "linear" }>;
  readonly point?: never;
}

export type ObjectiveEvidence =
  | ScoredPoint
  | LowerBound
  | Readonly<{
      kind: "attainment";
      value: ExactRational;
      point: ExactVector;
      score: ScoredPoint;
      lower: LowerBound;
    }>;

export const membershipSlots = (
  member: ScoredPoint["membership"]["evidence"],
) => member.point.length + member.premises.length + 1;

export const lowerSlots = (lower: LowerBound) =>
  lower.proof.terms.length * 2 + 1;

export function objectiveDecision(
  run: () => ObjectiveVerdict,
): ObjectiveVerdict {
  try {
    return run();
  } catch (error) {
    const status = replayStop(error);
    if (status)
      return status.kind === "exhausted"
        ? { kind: "unresolved", reason: status.kind, resource: status.resource }
        : { kind: "unresolved", reason: status.kind };
    if (error instanceof TypeError || error instanceof RangeError)
      return { kind: "rejected" };
    return { kind: "unresolved", reason: "execution-error" };
  }
}

type Issuer = ReturnType<
  typeof createReceiptIssuer<ObjectiveClaim, ObjectiveEvidence>
>;

function capture(
  issuer: Issuer,
  budget: Budget,
  expected: AffineMinimum,
  kind: ObjectiveClaimKind,
  check: (retain: Retain) => ObjectiveEvidence | undefined,
): ObjectiveVerdict {
  const leases: StorageLease[] = [];
  const retain: Retain = (slots) => {
    const lease = admit(() => budget.allocate(slots));
    leases.push(lease);
    return lease;
  };
  const release = () => {
    for (const lease of leases) lease.release();
    leases.length = 0;
  };
  let issued = false;
  try {
    const owner = retain(1);
    const ancestry = retainedBranchSlots(expected.scope);
    if (ancestry) retain(ancestry);
    const evidence = check(retain);
    if (!evidence) return { kind: "rejected" };
    const claim = issuer.issue(owner, evidence, release, (releaseClaim) =>
      Object.freeze({ expected, kind, release: releaseClaim }),
    );
    issued = true;
    return { kind: "checked", claim };
  } finally {
    if (!issued) release();
  }
}

export function createObjectiveIssuer() {
  const issuer = createReceiptIssuer<ObjectiveClaim, ObjectiveEvidence>();
  return {
    capture: capture.bind(undefined, issuer),
    inspect: (claim: ObjectiveClaim) => {
      const state = issuer.state(claim);
      return state?.kind === "live" ? state.evidence : undefined;
    },
    state: issuer.state,
  };
}
