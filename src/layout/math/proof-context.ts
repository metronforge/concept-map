import { requireScope, type Scope } from "./scope.js";

export type Proposition =
  "nonempty" | "empty" | "grid-only" | "rational-nonempty";

export interface ExpectedProof {
  readonly scope: Scope;
  readonly proposition: Proposition;
}

const expectations = new WeakSet<ExpectedProof>();

/** Called by the request owner independently of the proof producer. */
export function expectProof(
  scope: Scope,
  proposition: Proposition,
): ExpectedProof {
  requireScope(scope);
  if (
    proposition !== "nonempty" &&
    proposition !== "empty" &&
    proposition !== "grid-only" &&
    proposition !== "rational-nonempty"
  )
    throw new TypeError("Unknown proposition");
  if (
    (proposition === "grid-only" || proposition === "rational-nonempty") &&
    scope.domain.kind !== "grid"
  )
    throw new TypeError("Expected an original grid");
  const expected = Object.freeze({ scope, proposition });
  expectations.add(expected);
  return expected;
}

export function requireExpectation(expected: ExpectedProof): void {
  if (!expectations.has(expected))
    throw new TypeError("Unissued proof expectation");
}
