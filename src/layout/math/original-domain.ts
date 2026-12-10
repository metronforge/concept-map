import { field, record } from "./input.js";
import {
  exactRational,
  requireCoordinateSpace,
  type CoordinateSpace,
  type ExactRational,
} from "./values.js";

export type OriginalDomain =
  | Readonly<{ kind: "rational"; space: CoordinateSpace }>
  | Readonly<{ kind: "grid"; space: CoordinateSpace; step: ExactRational }>;

const domains = new WeakSet<OriginalDomain>();

/** Construct the full rational space or the zero-origin grid (step Z)^d. */
export function originalDomain(
  space: CoordinateSpace,
  input: unknown,
): OriginalDomain {
  requireCoordinateSpace(space);
  const value = record(input);
  const kind = field(value, "kind");
  if (kind !== "rational" && kind !== "grid")
    throw new TypeError("Unsupported original domain");
  const domain = Object.freeze(
    kind === "rational"
      ? { kind, space }
      : { kind, space, step: gridStep(value) },
  );
  domains.add(domain);
  return domain;
}

function gridStep(value: object) {
  const step = exactRational(field(value, "step"));
  if (step.numerator <= 0n) throw new RangeError("Grid step must be positive");
  return step;
}

export function requireDomain(domain: OriginalDomain, space: CoordinateSpace) {
  if (!domains.has(domain) || domain.space !== space)
    throw new TypeError("Unvalidated or foreign original domain");
}
