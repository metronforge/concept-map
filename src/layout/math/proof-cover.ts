import type { Budget } from "./budget.js";
import { array, arrayLength, field } from "./input.js";
import { replayLinear } from "./proof-linear.js";
import type { Evidence, Retain } from "./proof-receipt.js";
import { admit } from "./proof-work.js";
import type { Scope } from "./scope.js";

/** Cover by every alternative of one mandatory top-level OR. No scope supplied
 * by a producer is treated as a covering branch. */
export function replayCover(
  budget: Budget,
  scope: Scope,
  group: unknown,
  raw: unknown,
  retain: Retain,
): Evidence | undefined {
  const cases = array(raw);
  for (const candidate of scope.model.ledger.groups) {
    admit(() => budget.charge({ proofSteps: 1 }));
    if (candidate !== group) continue;
    const { formula } = candidate;
    if (formula.kind !== "or" || arrayLength(cases) !== formula.children.length)
      return undefined;
    const checked: Evidence[] = [];
    for (const [i, alternative] of formula.children.entries()) {
      admit(() => budget.charge({ branchVisits: 1 }));
      retain(1);
      const evidence = replayLinear(
        budget,
        scope,
        field(cases, i),
        retain,
        alternative,
      );
      if (!evidence) return undefined;
      checked.push(evidence);
    }
    return Object.freeze({
      kind: "cover",
      group: candidate,
      cases: Object.freeze(checked),
    });
  }
  return undefined;
}
