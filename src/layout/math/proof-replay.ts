import type { Budget } from "./budget.js";
import { field } from "./input.js";
import type { ExpectedProof } from "./proof-context.js";
import { replayCover } from "./proof-cover.js";
import { replayGridExclusion } from "./proof-grid.js";
import { replayLogical } from "./proof-logical.js";
import { replayLinear } from "./proof-linear.js";
import { replayMembership } from "./proof-membership.js";
import type { Retain } from "./proof-receipt.js";

export function replay(
  budget: Budget,
  expected: ExpectedProof,
  proof: object,
  rule: string,
  retain: Retain,
) {
  const { scope, proposition } = expected;
  if (
    rule === "membership" &&
    (proposition === "nonempty" || proposition === "rational-nonempty")
  )
    return replayMembership(
      budget,
      scope,
      field(proof, "point"),
      retain,
      proposition === "rational-nonempty",
    );
  if (proposition !== "empty") return undefined;
  switch (rule) {
    case "linear":
      return replayLinear(budget, scope, field(proof, "terms"), retain);
    case "cover": {
      const group = field(proof, "group");
      return replayCover(budget, scope, group, field(proof, "cases"), retain);
    }
    case "logical":
      return replayLogical(budget, scope, field(proof, "tree"), retain);
    case "grid-divisibility": {
      const certificate = field(proof, "certificate");
      return replayGridExclusion(budget, scope, certificate, retain);
    }
    default:
      return undefined;
  }
}
