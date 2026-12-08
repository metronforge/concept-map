import type { Budget } from "./budget.js";
import { allowed, quantity, type Control } from "./resource-values.js";
import type { Formula } from "./formula.js";
import { array, arrayLength, field, record } from "./input.js";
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

interface BranchChoice {
  readonly parent: Scope;
  readonly slots: number;
  readonly disjunction: Extract<Formula, { kind: "and" | "or" }>;
}

const choices = new WeakMap<Scope, BranchChoice>();

/** Logical slots for a branch scope, its new AND node, child tuple and ancestry. */
export const branchScopeSlots = 4;

export function retainedBranchSlots(scope: Scope): number {
  return choices.get(scope)?.slots ?? 0;
}

/** Install one exact alternative of an independently located conjunct.
 * The caller admits branchScopeSlots before holding this scope. */
export function withAlternative(
  location: LocatedConjunct,
  index: number,
): Scope {
  const issued = conjuncts.get(location);
  if (!issued || issued.node.kind !== "or")
    throw new TypeError("Expected an issued disjunction");
  const { scope, node } = issued;
  const alternative = node.children[index];
  if (!Number.isSafeInteger(index) || index < 0 || !alternative)
    throw new RangeError("Unknown disjunction alternative");
  const branch: Formula = Object.freeze({
    kind: "and",
    children: Object.freeze([scope.branch, alternative]),
  });
  const result = Object.freeze({ ...scope, branch });
  scopes.add(result);
  choices.set(result, {
    parent: scope,
    disjunction: node,
    slots: retainedBranchSlots(scope) + branchScopeSlots,
  });
  return result;
}

export interface LocatedConjunct {
  readonly node: Formula;
}

const conjuncts = new WeakMap<
  LocatedConjunct,
  { scope: Scope; node: Formula }
>();

export interface ConjunctAddress {
  /** Mandatory group indices first, then branch and selection. */
  readonly root: number;
  readonly path: readonly number[];
}

/** The caller supplies a locator, never its interpretation or a child scope. */
export function locateConjunct(
  scope: Scope,
  address: unknown,
  budget: Budget,
): Control<LocatedConjunct | undefined> {
  requireScope(scope);
  const input = record(address);
  const root = quantity(field(input, "root"));
  const path = array(field(input, "path"));
  const length = arrayLength(path);
  let node = scopeRoot(scope, root);
  for (let i = 0; i < length; i++) {
    const step = budget.charge({ booleanNodes: 1, work: 1 });
    if (step.kind !== "allowed") return step;
    if (node?.kind !== "and") return allowed(undefined);
    node = node.children[quantity(field(path, i))];
  }
  if (!node) return allowed(undefined);
  const step = budget.charge({ booleanNodes: 1, work: 1 });
  if (step.kind !== "allowed") return step;
  const result = Object.freeze({ node });
  conjuncts.set(result, { scope, node });
  return allowed(result);
}

export function scopeRoot(scope: Scope, index: number): Formula | undefined {
  const groups = scope.model.ledger.groups;
  if (index === groups.length) return scope.branch;
  if (index === groups.length + 1) return scope.selection;
  return groups[index]?.formula;
}

export function alreadyChosen(
  scope: Scope,
  node: Formula,
  budget: Budget,
): Control<boolean> {
  let choice = choices.get(scope);
  while (choice) {
    const step = budget.charge({ work: 1 });
    if (step.kind !== "allowed") return step;
    if (choice.disjunction === node) return allowed(true);
    choice = choices.get(choice.parent);
  }
  return allowed(false);
}
