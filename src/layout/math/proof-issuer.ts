import type { StorageLease } from "./budget.js";
import type { ExpectedProof } from "./proof-context.js";
import type { CheckedClaim, Evidence, EvidenceState } from "./proof-receipt.js";

interface Receipt {
  readonly read: () => Evidence | undefined;
  released: boolean;
}

/** Each verifier owns its issuer. A separate issuer cannot forge its receipts. */
export function createClaimIssuer() {
  const receipts = new WeakMap<CheckedClaim, Receipt>();
  function issue(
    expected: ExpectedProof,
    slot: StorageLease,
    evidence: Evidence,
    dispose: () => void,
  ): CheckedClaim {
    const receipt: Receipt = { read: slot.hold(evidence), released: false };
    const claim = Object.freeze({
      expected,
      release: () => {
        if (receipt.released) return false;
        receipt.released = true;
        dispose();
        return true;
      },
    });
    receipts.set(claim, receipt);
    return claim;
  }

  function state(claim: CheckedClaim): EvidenceState | undefined {
    const receipt = receipts.get(claim);
    if (!receipt) return undefined;
    if (receipt.released) return { kind: "unavailable", reason: "released" };
    const evidence = receipt.read();
    return evidence
      ? { kind: "live", evidence }
      : { kind: "unavailable", reason: "budget-closed" };
  }

  return { issue, state };
}
