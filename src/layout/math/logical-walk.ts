import { requireBudget, type Budget } from "./budget.js";
import {
  findBranch,
  openBranch,
  type BranchFrontier,
  type BranchRestriction,
} from "./logical-branches.js";
import { allowed, type Control } from "./resource-values.js";
import { requireScope, type ConjunctAddress, type Scope } from "./scope.js";

type Split = Exclude<BranchFrontier, { kind: "no-split" }>;

interface Frame {
  readonly split: Split;
  readonly parent: Scope;
  index: number;
  child?: BranchRestriction;
}

export interface BranchLeaf {
  readonly scope: Scope;
  readonly falseAt?: ConjunctAddress;
  readonly trail: readonly Readonly<{
    address: ConjunctAddress;
    alternative: number;
  }>[];
}

function advance(stack: Frame[], budget: Budget): Control<Scope | undefined> {
  while (stack.length > 0) {
    const frame = stack.at(-1)!;
    frame.child?.release();
    delete frame.child;
    if (frame.index < frame.split.alternativeCount) {
      const child = openBranch(
        frame.parent,
        frame.split.address,
        frame.index,
        budget,
      );
      if (child.kind !== "allowed") return child;
      if (!child.value)
        throw new Error("Owned branch address lost applicability");
      frame.index++;
      frame.child = child.value;
      return allowed(child.value.scope);
    }
    stack.pop();
    frame.split.release();
  }
  return allowed(undefined);
}

function leaf(
  scope: Scope,
  stack: readonly Frame[],
  result: BranchFrontier,
): BranchLeaf {
  return Object.freeze({
    scope,
    falseAt: result.kind === "false" ? result.address : undefined,
    trail: Object.freeze(
      stack.map(({ split, index }) =>
        Object.freeze({ address: split.address, alternative: index - 1 }),
      ),
    ),
  });
}

function* emitLeaf(
  scope: Scope,
  stack: readonly Frame[],
  result: BranchFrontier,
  budget: Budget,
): Generator<BranchLeaf, Control<void>, void> {
  try {
    const work = budget.charge({ work: stack.length + 1 });
    if (work.kind !== "allowed") return work;
    const lease = budget.allocate(stack.length + 1);
    if (lease.kind !== "allowed") return lease;
    try {
      yield leaf(scope, stack, result);
      return budget.checkpoint();
    } finally {
      lease.value.release();
    }
  } finally {
    if (result.kind !== "no-split") result.release();
  }
}

/** Deterministic lazy DFS. A completed walk is not an emptiness receipt.
 * The leaf and trail borrow the walk's slots until advancing or returning.
 * Proof verification independently retains the branch scope in checked receipts.
 * Other callers acquire retained storage before keeping a returned leaf. */
export function* walkBranches(
  original: Scope,
  budget: Budget,
): Generator<BranchLeaf, Control<void>, void> {
  requireScope(original);
  requireBudget(budget);
  let scope = original;
  const stack: Frame[] = [];
  try {
    for (;;) {
      const found = findBranch(scope, budget);
      if (found.kind !== "allowed") return found;
      if (found.value.kind === "split") {
        stack.push({ split: found.value, parent: scope, index: 0 });
      } else {
        const stepped = yield* emitLeaf(scope, stack, found.value, budget);
        if (stepped.kind !== "allowed") return stepped;
      }
      const next = advance(stack, budget);
      if (next.kind !== "allowed") return next;
      if (!next.value) return allowed(undefined);
      scope = next.value;
    }
  } finally {
    for (const frame of stack) {
      frame.child?.release();
      frame.split.release();
    }
  }
}
