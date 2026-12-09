import { admitDifferenceScope } from "../difference/rows.js";
import type { Budget } from "../math/budget.js";
import { expectProof } from "../math/proof-context.js";
import { verify } from "../math/proof.js";
import { requireScope, type Scope } from "../math/scope.js";
import { solveSingleton } from "../math/singleton.js";
import { admit } from "../shadow/work.js";

/** Source correspondence has already checked the measured centre equations.
 * The neutral operation independently determines whether their applicable
 * equality rows form a full-rank triangular system. */
export function checkSingleton(scope: Scope, budget: Budget) {
  const { model } = requireScope(scope);
  if (
    model.space.coordinates.length !== 6 ||
    (model.ledger.occurrences.length !== 6 &&
      model.ledger.occurrences.length !== 7) ||
    !admitDifferenceScope(scope, budget)
  )
    return { kind: "unsupported", reason: "singleton-scope" } as const;
  const solved = solveSingleton(scope, budget);
  if (solved.kind === "unfixed") return solved;
  if (solved.kind === "execution-error")
    throw new Error("Singleton budget operation failed");
  if (solved.kind !== "singleton") return admit<never>(() => solved);
  try {
    const { point } = solved;
    const onGrid = point.every(({ denominator }) => denominator === 1n);
    const expected = expectProof(
      scope,
      onGrid ? "nonempty" : "rational-nonempty",
    );
    const outcome = verify(
      expected,
      { scope, rule: "membership", point },
      budget,
    );
    return outcome.kind === "checked" && !onGrid
      ? ({ kind: "off-grid", claim: outcome.claim } as const)
      : outcome;
  } finally {
    solved.release();
  }
}
