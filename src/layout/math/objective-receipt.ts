import type { Budget, StorageLease } from "./budget.js";
import type { AffineMinimum } from "./objective-context.js";
import type { Evidence, Retain } from "./proof-receipt.js";
import { admit, replayStop } from "./proof-work.js";
import type { Resource } from "./resource-values.js";
import type { ExactRational, ExactVector } from "./values.js";

export type ObjectiveClaimKind = "score" | "lower" | "attainment";

export interface ObjectiveClaim {
  readonly expected: AffineMinimum;
  readonly kind: ObjectiveClaimKind;
  readonly release: () => void;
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

export interface ObjectiveEvidence {
  readonly value: ExactRational;
  readonly point?: ExactVector;
  readonly proof?: Evidence;
}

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

/** Each issuer owns its checked handles. Only the objective verifier exposes
 * inspection from its particular issuer. */
type ReceiptStore = WeakMap<
  ObjectiveClaim,
  () => ObjectiveEvidence | undefined
>;

function capture(
  receipts: ReceiptStore,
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
    const evidence = check(retain);
    if (!evidence) return { kind: "rejected" };
    const claim = Object.freeze({ expected, kind, release });
    receipts.set(claim, owner.hold(evidence));
    issued = true;
    return { kind: "checked", claim };
  } finally {
    if (!issued) release();
  }
}

export function createObjectiveIssuer() {
  const receipts: ReceiptStore = new WeakMap();
  return {
    capture: capture.bind(undefined, receipts),
    inspect: (claim: ObjectiveClaim) => receipts.get(claim)?.(),
  };
}
