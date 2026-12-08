import { requireBudget, type Budget } from "./budget.js";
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

function openTrial(
  base: Checkpoint,
  budget: Budget,
  compare: (base: Checkpoint, candidate: Checkpoint) => Transition<Scope>,
) {
  const state: TrialState = {
    budget,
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
    discard: () => {
      state.closed = true;
      state.stage = { scope: base.scope };
    },
    publish: (expected: Scope) => {
      if (state.closed) return { kind: "closed" } as const;
      const candidate = state.stage;
      if (candidate.scope !== expected) return stale();
      const status = state.budget.charge({ work: 1 });
      if (status.kind !== "allowed") return status;
      if (state.closed || state.stage !== candidate) return stale();
      const result = compare(base, candidate);
      if (result.kind === "allowed") state.closed = true;
      return result;
    },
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
    begin: (budget: Budget) =>
      openTrial(current, requireBudget(budget), (base, candidate) => {
        if (current !== base) return stale();
        current = { scope: candidate.scope };
        return allowed(current.scope);
      }),
  });
}
