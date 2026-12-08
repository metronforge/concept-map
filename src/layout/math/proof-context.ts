import { requireScope, type Scope } from "./scope.js";

export type Proposition = "nonempty" | "empty" | "grid-only";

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
    proposition !== "grid-only"
  )
    throw new TypeError("Unknown proposition");
  const expected = Object.freeze({ scope, proposition });
  expectations.add(expected);
  return expected;
}

export function requireExpectation(expected: ExpectedProof): void {
  if (!expectations.has(expected))
    throw new TypeError("Unissued proof expectation");
}
