import { requireBudget, type Budget, type StorageLease } from "./budget.js";
import type { Formula } from "./formula.js";
import { allowed, quantity, type Control } from "./resource-values.js";
import {
  alreadyChosen,
  branchScopeSlots,
  locateConjunct,
  requireScope,
  scopeRoot,
  withAlternative,
  type ConjunctAddress,
  type Scope,
} from "./scope.js";

export type BranchFrontier =
  | Readonly<{ kind: "no-split" }>
  | Readonly<{
      kind: "split" | "false";
      address: ConjunctAddress;
      alternativeCount: number;
      release: () => boolean;
    }>;

interface Scan {
  readonly scope: Scope;
  readonly budget: Budget;
  readonly seen: Set<Formula>;
  readonly leases: StorageLease[];
}

interface Frame {
  readonly children: readonly Formula[];
  index: number;
}

function seek(
  scan: Scan,
  node: Formula,
): Control<"split" | "false" | undefined> {
  const step = scan.budget.charge({ booleanNodes: 1, work: 1 });
  if (step.kind !== "allowed") return step;
  if (scan.seen.has(node)) return allowed(undefined);
  const lease = scan.budget.allocate(1);
  if (lease.kind !== "allowed") return lease;
  scan.leases.push(lease.value);
  scan.seen.add(node);
  if (node.kind === "false") return allowed("false");
  if (node.kind !== "or") return allowed(undefined);
  const chosen = alreadyChosen(scan.scope, node, scan.budget);
  if (chosen.kind !== "allowed") return chosen;
  return allowed(chosen.value ? undefined : "split");
}

function frontier(
  scan: Scan,
  root: number,
  stack: readonly Frame[],
  node: Formula,
  kind: "split" | "false",
): Control<BranchFrontier> {
  const work = scan.budget.charge({ work: stack.length + 1 });
  if (work.kind !== "allowed") return work;
  const lease = scan.budget.allocate(stack.length + 1);
  if (lease.kind !== "allowed") return lease;
  const path = Object.freeze(stack.map(({ index }) => index - 1));
  return allowed(
    Object.freeze({
      kind,
      address: Object.freeze({ root, path }),
      alternativeCount: node.kind === "or" ? node.children.length : 0,
      release: lease.value.release,
    }),
  );
}

function next(stack: Frame[]): Formula | undefined {
  while (stack.length > 0) {
    const parent = stack.at(-1)!;
    const child = parent.children[parent.index++];
    if (child) return child;
    stack.pop();
  }
  return undefined;
}

function scanRoot(
  scan: Scan,
  root: number,
): Control<BranchFrontier | undefined> {
  const stack: Frame[] = [];
  let node = scopeRoot(scan.scope, root);
  while (node) {
    const prior = scan.seen.has(node);
    const found = seek(scan, node);
    if (found.kind !== "allowed") return found;
    if (found.value) return frontier(scan, root, stack, node, found.value);
    if (!prior && node.kind === "and" && node.children.length > 0) {
      const lease = scan.budget.allocate(1);
      if (lease.kind !== "allowed") return lease;
      scan.leases.push(lease.value);
      stack.push({ children: node.children, index: 0 });
    }
    node = next(stack);
  }
  return allowed(undefined);
}

/** Traverse one conjunctive path at a time, without expanding the disjunction. */
export function findBranch(
  scope: Scope,
  budget: Budget,
): Control<BranchFrontier> {
  requireScope(scope);
  requireBudget(budget);
  const scan: Scan = { scope, budget, seen: new Set(), leases: [] };
  try {
    for (let root = 0; root < scope.model.ledger.groups.length + 2; root++) {
      const result = scanRoot(scan, root);
      if (result.kind !== "allowed") return result;
      if (result.value) return allowed(result.value);
    }
    return allowed(Object.freeze({ kind: "no-split" }));
  } finally {
    for (const lease of scan.leases) lease.release();
  }
}

export interface BranchRestriction {
  readonly scope: Scope;
  readonly release: () => boolean;
}

/** Materialize just one alternative with original rows and coordinate frame. */
export function openBranch(
  parent: Scope,
  address: ConjunctAddress,
  index: number,
  budget: Budget,
): Control<BranchRestriction | undefined> {
  requireBudget(budget);
  const selected = quantity(index);
  const lease = budget.allocate(branchScopeSlots);
  if (lease.kind !== "allowed") return lease;
  let kept = false;
  try {
    const location = locateConjunct(parent, address, () =>
      budget.charge({ booleanNodes: 1, work: 1 }),
    );
    if (location.kind !== "allowed") return location;
    if (location.value?.node.kind !== "or") return allowed(undefined);
    if (selected >= location.value.node.children.length)
      return allowed(undefined);
    const visit = budget.charge({ branchVisits: 1, work: 1 });
    if (visit.kind !== "allowed") return visit;
    const scope = withAlternative(location.value, selected);
    kept = true;
    return allowed(Object.freeze({ scope, release: lease.value.release }));
  } finally {
    if (!kept) lease.value.release();
  }
}
