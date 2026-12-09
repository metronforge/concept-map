import { field, identifier, record } from "./input.js";
import { requireScope, type Scope } from "./scope.js";
import {
  exactRational,
  exactVector,
  type ExactRational,
  type ExactVector,
} from "./values.js";

export interface AffineMinimum {
  readonly scope: Scope;
  readonly policy: string;
  readonly stage: string;
  readonly unit: string;
  readonly coefficients: ExactVector;
  readonly offset: ExactRational;
}

const expected = new WeakSet<AffineMinimum>();

/** A single stage on its declared original scope. This does not certify that
 * an earlier stage was solved or that its attaining set was chosen as scope. */
export function expectAffineMinimum(
  scope: Scope,
  input: unknown,
): AffineMinimum {
  requireScope(scope);
  const value = record(input);
  const request = Object.freeze({
    scope,
    policy: identifier(field(value, "policy")),
    stage: identifier(field(value, "stage")),
    unit: identifier(field(value, "unit")),
    coefficients: exactVector(scope.model.space, field(value, "coefficients")),
    offset: exactRational(field(value, "offset")),
  });
  expected.add(request);
  return request;
}

export function requireMinimum(request: AffineMinimum): void {
  if (!expected.has(request))
    throw new TypeError("Expected an issued minimum request");
}
