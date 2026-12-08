import type { Invocation } from "./invocation.js";
import {
  allowed,
  resourceKeys,
  zeroCounters,
  type Control,
  type Counter,
  type Counters,
  type readLimits,
} from "./resource-values.js";

export interface BudgetSnapshot {
  readonly limit: Counters;
  /** Local charges and settled descendants only. Active descendants' spending
   * is included in reserved, not available or settledSpent. */
  readonly settledSpent: Counters;
  /** Outstanding child allocations, including work they already consumed. */
  readonly reserved: Counters;
  readonly available: Counters;
  readonly storage: Readonly<{
    limit: number;
    live: number;
    reserved: number;
    peakCommitted: number;
  }>;
  readonly closed: boolean;
}

type OwnedLimits = ReturnType<typeof readLimits>;

export interface State {
  readonly limits: OwnedLimits;
  readonly invocation: Invocation;
  parent?: State;
  readonly children: Set<State>;
  retained?: Set<{ value: unknown }>;
  readonly spent: Record<Counter, number>;
  readonly reserved: Record<Counter, number>;
  live: number;
  reservedStorage: number;
  peakCommitted: number;
  closed: boolean;
}

export function newState(
  limits: OwnedLimits,
  invocation: Invocation,
  parent?: State,
): State {
  return {
    limits,
    invocation,
    parent,
    children: new Set(),
    spent: zeroCounters(),
    reserved: zeroCounters(),
    live: 0,
    reservedStorage: 0,
    peakCommitted: 0,
    closed: false,
  };
}

export function permission(state: State): Control<void> {
  if (state.closed) return { kind: "closed" };
  if (state.invocation.cancelled()) return { kind: "cancelled" };
  // Polling an adapter may execute caller code. Recheck the lifetime afterwards.
  return state.closed ? { kind: "closed" } : allowed(undefined);
}

export function available(state: State, key: Counter): number {
  return state.limits.counters[key] - state.spent[key] - state.reserved[key];
}

export function shortage(state: State, amount: Counters): Counter | undefined {
  return resourceKeys.find((key) => amount[key] > available(state, key));
}

export function storageAvailable(state: State): number {
  return state.limits.storage - state.live - state.reservedStorage;
}

export function updatePeak(state: State): void {
  state.peakCommitted = Math.max(
    state.peakCommitted,
    state.live + state.reservedStorage,
  );
}

export function snapshot(state: State): BudgetSnapshot {
  const remaining = zeroCounters();
  for (const key of resourceKeys) remaining[key] = available(state, key);
  return Object.freeze({
    limit: state.limits.counters,
    settledSpent: Object.freeze({ ...state.spent }),
    reserved: Object.freeze({ ...state.reserved }),
    available: Object.freeze(remaining),
    storage: Object.freeze({
      limit: state.limits.storage,
      live: state.live,
      reserved: state.reservedStorage,
      peakCommitted: state.peakCommitted,
    }),
    closed: state.closed,
  });
}

function settle(state: State): void {
  state.closed = true;
  for (const cell of state.retained ?? []) cell.value = undefined;
  state.retained = undefined;
  state.live = 0;
  const parent = state.parent;
  if (!parent) return;
  for (const key of resourceKeys) {
    parent.reserved[key] -= state.limits.counters[key];
    parent.spent[key] += state.spent[key];
  }
  parent.reservedStorage -= state.limits.storage;
  parent.children.delete(state);
  state.parent = undefined;
}

/** Closing a subtree invalidates every descendant and local storage lease.
 * Its data must not escape the logical storage lifetime without a new charge.
 * Descendant consumption is settled once, even during cancellation. */
export function finish(state: State): void {
  if (state.closed) return;
  const stack = [state];
  while (stack.length) {
    const current = stack[stack.length - 1];
    const child = current.children.values().next();
    if (!child.done) stack.push(child.value);
    else {
      settle(current);
      stack.pop();
    }
  }
}
