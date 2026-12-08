import type { Formula } from "./formula.js";
import { field, record } from "./input.js";
import { requireModel, scopePredicate, type Model } from "./ledger.js";
import {
  exactRational,
  requireCoordinateSpace,
  type CoordinateSpace,
  type ExactRational,
} from "./values.js";

export type OriginalDomain =
  | Readonly<{ kind: "rational"; space: CoordinateSpace }>
  | Readonly<{ kind: "grid"; space: CoordinateSpace; step: ExactRational }>;

export interface Scope {
  readonly model: Model;
  readonly branch: Formula;
  readonly selection: Formula;
  readonly domain: OriginalDomain;
}

const domains = new WeakSet<OriginalDomain>();
const scopes = new WeakSet<Scope>();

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

/** Branch and selection inputs use local occurrence names, each in its own namespace. */
export function createScope(
  model: Model,
  domain: OriginalDomain,
  branch?: unknown,
  selection?: unknown,
): Scope {
  requireModel(model);
  if (!domains.has(domain) || domain.space !== model.space)
    throw new TypeError("Unvalidated or foreign original domain");
  const scope = Object.freeze({
    model,
    domain,
    branch: scopePredicate(model.space, branch),
    selection: scopePredicate(model.space, selection),
  });
  scopes.add(scope);
  return scope;
}

/** Admission authenticates the issued scope, without comparing denotations. */
export function requireScope(input: unknown): Scope {
  const scope = record(input) as Scope;
  if (!scopes.has(scope)) throw new TypeError("Unvalidated scope");
  return scope;
}
