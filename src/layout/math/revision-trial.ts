import { requireBudget, type Budget, type StorageLease } from "./budget.js";
import type { Model } from "./ledger.js";
import { allowed, type Control } from "./resource-values.js";
import { rebuildRevision } from "./revision-ledger.js";
import { createScope, requireScope, type Scope } from "./scope.js";

interface Checkpoint {
  readonly scope: Scope;
  readonly previous?: Checkpoint;
}

export interface RevisionEdit {
  readonly revisionLabel: string;
  readonly withdraw: readonly string[];
  readonly insert?: Model;
}

type Transition<T> = Control<T> | Readonly<{ kind: "stale" }>;

function stale(): Transition<never> {
  return { kind: "stale" };
}

interface TrialState {
  readonly budget: Budget;
  readonly lease: StorageLease;
  stage: Checkpoint;
  closed: boolean;
}

function stageEdit(state: TrialState, edit: RevisionEdit): Transition<Scope> {
  if (state.closed) return { kind: "closed" };
  const before = state.stage;
  const result = rebuildRevision(
    before.scope.model,
    edit.revisionLabel,
    edit.withdraw,
    edit.insert,
    state.budget,
  );
  if (result.kind !== "allowed") return result;
  if (state.closed || state.stage !== before) return stale();
  // Mandatory edits cannot carry old, base-relative assumptions forward.
  const scope = createScope(result.value, before.scope.domain);
  state.stage = { scope, previous: before };
  return allowed(scope);
}

function stageScope(state: TrialState, candidate: Scope): Transition<Scope> {
  if (state.closed) return { kind: "closed" };
  const before = state.stage;
  const scope = requireScope(candidate);
  if (scope.model !== before.scope.model)
    throw new TypeError("Scope belongs to another revision");
  if (scope.domain !== before.scope.domain)
    throw new TypeError("Scoped trials preserve the original domain");
  const status = state.budget.charge({ work: 1 });
  if (status.kind !== "allowed") return status;
  if (state.closed || state.stage !== before) return stale();
  state.stage = { scope, previous: before };
  return allowed(scope);
}

function closeTrial(state: TrialState, scope: Scope): boolean {
  if (state.closed) return false;
  state.closed = true;
  state.stage = { scope };
  state.lease.release();
  return true;
}

function publishTrial(
  state: TrialState,
  expected: Scope,
  compare: (candidate: Checkpoint) => Transition<Scope>,
): Transition<Scope> {
  if (state.closed) return { kind: "closed" };
  const candidate = state.stage;
  if (candidate.scope !== expected) return stale();
  const status = state.budget.charge({ work: 1 });
  if (status.kind !== "allowed") return status;
  if (state.closed || state.stage !== candidate) return stale();
  const result = compare(candidate);
  if (result.kind === "allowed") closeTrial(state, result.value);
  return result;
}

function openTrial(
  base: Checkpoint,
  budget: Budget,
  lease: StorageLease,
  compare: (base: Checkpoint, candidate: Checkpoint) => Transition<Scope>,
) {
  const state: TrialState = {
    budget,
    lease,
    stage: { scope: base.scope },
    closed: false,
  };
  return Object.freeze({
    current: () => state.stage.scope,
    edit: (edit: RevisionEdit) => stageEdit(state, edit),
    selectScope: (scope: Scope) => stageScope(state, scope),
    rollback: () => {
      const previous = state.stage.previous;
      if (state.closed || previous === undefined) return false;
      state.stage = previous;
      return true;
    },
    discard: () => closeTrial(state, base.scope),
    publish: (expected: Scope) =>
      publishTrial(state, expected, (candidate) => compare(base, candidate)),
  });
}

/**
 * A mathematical publication slot only. The application remains responsible
 * for checking source correspondence and adopting drawings. Every successful
 * publication gets a fresh compare token, even when scopes are identical.
 */
export function createRevisionSlot(initial: Scope) {
  let current: Checkpoint = { scope: requireScope(initial) };
  return Object.freeze({
    current: () => current.scope,
    // Retain one logical slot per live trial. Discard abandoned trials, even
    // after cancellation or exhaustion. Publishing disposes the trial itself.
    begin: (budget: Budget) => {
      requireBudget(budget);
      const work = budget.charge({ work: 1 });
      if (work.kind !== "allowed") return work;
      const storage = budget.allocate(1);
      if (storage.kind !== "allowed") return storage;
      return allowed(
        openTrial(current, budget, storage.value, (base, candidate) => {
          if (current !== base) return stale();
          current = { scope: candidate.scope };
          return allowed(current.scope);
        }),
      );
    },
  });
}
