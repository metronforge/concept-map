import type { Budget, StorageLease } from "../math/budget.js";
import type { Formula, Occurrence } from "../math/formula.js";
import { requireModel, type Model } from "../math/ledger.js";
import {
  accountScalar,
  requireAllowance,
  scratch,
} from "../math/revision-meter.js";
import { createScope, type Scope } from "../math/scope.js";

function appendAtoms(
  formula: Formula,
  append: (occurrence: Occurrence) => void,
): boolean {
  if (formula.kind === "true") return true;
  if (formula.kind === "atom") {
    append(formula.occurrence);
    return true;
  }
  // Branch coverage belongs to a separate capability.
  if (formula.kind !== "and") return false;
  for (const child of formula.children) {
    if (child.kind !== "atom") return false;
    append(child.occurrence);
  }
  return true;
}

/** Build a selection-only conjunction from immutable compiled occurrences.
 * Return the new scope's leases so a dropped trial can discard its storage. */
export function appendPreference(
  current: Scope,
  group: Model,
  budget: Budget,
  leases: StorageLease[],
): Scope | undefined {
  requireModel(group);
  if (
    group.space !== current.model.space ||
    group.measurement !== current.model.measurement ||
    group.ledger.groups.length !== 1
  )
    return undefined;
  requireAllowance(budget.checkDimension(group.space.coordinates.length));
  const meter = scratch(budget, leases);
  meter(4, 1);
  const occurrences: Pick<Occurrence, "id" | "row" | "origin">[] = [];
  const children: { kind: "atom"; occurrence: string }[] = [];
  const append = ({ origin, row }: Occurrence) => {
    meter(6 + row.coefficients.length * 2, 1);
    for (const value of row.coefficients) accountScalar(budget, value);
    accountScalar(budget, row.bound);
    const id = String(occurrences.length);
    occurrences.push({ id, origin, row });
    children.push({ kind: "atom", occurrence: id });
  };
  if (!appendAtoms(current.selection, append)) return undefined;
  if (!appendAtoms(group.ledger.groups[0]!.formula, append)) return undefined;
  return createScope(current.model, current.domain, undefined, {
    occurrences,
    formula: { kind: "and", children },
  });
}
