import type { StorageLease } from "./budget.js";
import type { ExpectedProof } from "./proof-context.js";
import type { CheckedClaim, Evidence } from "./proof-receipt.js";

interface Receipt<Payload> {
  readonly read: () => Payload | undefined;
  released: boolean;
}

/** Each verifier owns its issuer. A separate issuer cannot forge its receipts. */
export function createReceiptIssuer<Claim extends object, Payload>() {
  const receipts = new WeakMap<Claim, Receipt<Payload>>();

  function issue(
    slot: StorageLease,
    evidence: Payload,
    dispose: () => void,
    handle: (release: () => boolean) => Claim,
  ): Claim {
    const receipt: Receipt<Payload> = {
      read: slot.hold(evidence),
      released: false,
    };
    const claim = handle(() => {
      if (receipt.released) return false;
      receipt.released = true;
      dispose();
      return true;
    });
    receipts.set(claim, receipt);
    return claim;
  }

  function state(claim: Claim) {
    const receipt = receipts.get(claim);
    if (!receipt) return undefined;
    if (receipt.released)
      return { kind: "unavailable", reason: "released" } as const;
    const evidence = receipt.read();
    return evidence === undefined
      ? ({ kind: "unavailable", reason: "budget-closed" } as const)
      : ({ kind: "live", evidence } as const);
  }

  return { issue, state };
}

export function createClaimIssuer() {
  const issuer = createReceiptIssuer<CheckedClaim, Evidence>();
  return {
    state: issuer.state,
    issue: (
      expected: ExpectedProof,
      slot: StorageLease,
      evidence: Evidence,
      dispose: () => void,
    ) =>
      issuer.issue(slot, evidence, dispose, (release) =>
        Object.freeze({ expected, release }),
      ),
  };
}
