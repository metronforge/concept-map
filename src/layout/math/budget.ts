import { requireInvocation, type Invocation } from "./invocation.js";
import {
  allowed,
  counters,
  exhausted,
  quantity,
  readAllocation,
  readLimits,
  resourceKeys,
  type Allocation,
  type Charges,
  type Control,
  type Counters,
  type Limits,
} from "./resource-values.js";
import {
  available,
  finish,
  newState,
  permission,
  shortage,
  snapshot,
  storageAvailable,
  updatePeak,
  type BudgetSnapshot,
  type State,
} from "./budget-state.js";

export type { BudgetSnapshot } from "./budget-state.js";

export interface StorageLease {
  /** Release logical storage after its last use. Cumulative charges stay spent. */
  readonly release: () => boolean;
}

export interface Budget {
  readonly invocation: Invocation;
  readonly charge: (amount: Charges) => Control<void>;
  readonly reserve: (allocation: Allocation) => Control<Budget>;
  readonly allocate: (slots: number) => Control<StorageLease>;
  readonly checkDimension: (dimension: number) => Control<void>;
  readonly allocateCells: (
    rows: number,
    columns: number,
  ) => Control<StorageLease>;
  readonly arithmetic: (
    operandBits: number,
    intermediateBound: bigint,
    operations: number,
  ) => Control<void>;
  readonly checkpoint: () => Control<void>;
  readonly snapshot: () => BudgetSnapshot;
  readonly finish: () => void;
}

function chargeAllowed(state: State, amount: Counters): Control<void> {
  const missing = shortage(state, amount);
  if (missing) return exhausted(missing);
  for (const key of resourceKeys) state.spent[key] += amount[key];
  return allowed(undefined);
}

function reserve(state: State, raw: Allocation): Control<Budget> {
  const allocation = readAllocation(raw);
  const status = permission(state);
  if (status.kind !== "allowed") return status;
  const missing = shortage(state, allocation.counters);
  if (missing) return exhausted(missing);
  if (allocation.storage > storageAvailable(state)) return exhausted("storage");
  const child = newState(
    Object.freeze({ ...state.limits, ...allocation }),
    state.invocation,
    state,
  );
  for (const key of resourceKeys)
    state.reserved[key] += allocation.counters[key];
  state.reservedStorage += allocation.storage;
  updatePeak(state);
  state.children.add(child);
  return allowed(handle(child));
}

function allocateAllowed(state: State, slots: number): Control<StorageLease> {
  if (slots > available(state, "allocatedSlots"))
    return exhausted("allocatedSlots");
  if (slots > storageAvailable(state)) return exhausted("storage");
  state.spent.allocatedSlots += slots;
  state.live += slots;
  updatePeak(state);
  let released = false;
  return allowed(
    Object.freeze({
      release: () => {
        if (released || state.closed) return false;
        released = true;
        state.live -= slots;
        return true;
      },
    }),
  );
}

function allocateCells(
  state: State,
  rows: number,
  columns: number,
): Control<StorageLease> {
  const height = quantity(rows);
  const width = quantity(columns);
  const status = permission(state);
  if (status.kind !== "allowed") return status;
  if (Math.max(height, width) > state.limits.maxDimension)
    return exhausted("dimension");
  const slots = BigInt(height) * BigInt(width);
  if (slots > BigInt(available(state, "allocatedSlots")))
    return exhausted("allocatedSlots");
  if (slots > BigInt(storageAvailable(state))) return exhausted("storage");
  return allocateAllowed(state, Number(slots));
}

function arithmetic(
  state: State,
  operandBits: number,
  bound: bigint,
  operations: number,
): Control<void> {
  const bits = quantity(operandBits);
  const count = quantity(operations);
  if (typeof bound !== "bigint" || bound < 0n)
    throw new RangeError("Expected a nonnegative intermediate bit bound");
  const status = permission(state);
  if (status.kind !== "allowed") return status;
  if (bits > state.limits.maxBits || bound > BigInt(state.limits.maxBits))
    return exhausted("bits");
  return chargeAllowed(state, counters({ arithmetic: count }));
}

const issuedBudgets = new WeakSet<Budget>();
const rootedInvocations = new WeakSet<Invocation>();

export function requireBudget(budget: Budget): Budget {
  if (!issuedBudgets.has(budget)) throw new TypeError("Unvalidated budget");
  return budget;
}

function handle(state: State): Budget {
  const budget = Object.freeze({
    invocation: state.invocation,
    charge: (amount: Charges) => {
      const owned = counters(amount);
      const status = permission(state);
      return status.kind === "allowed" ? chargeAllowed(state, owned) : status;
    },
    reserve: (allocation: Allocation) => reserve(state, allocation),
    allocate: (slots: number) => {
      const size = quantity(slots);
      const status = permission(state);
      return status.kind === "allowed" ? allocateAllowed(state, size) : status;
    },
    checkDimension: (dimension: number): Control<void> => {
      const size = quantity(dimension);
      const status = permission(state);
      if (status.kind !== "allowed") return status;
      return size > state.limits.maxDimension
        ? exhausted("dimension")
        : allowed(undefined);
    },
    allocateCells: (rows: number, columns: number) =>
      allocateCells(state, rows, columns),
    arithmetic: (bits: number, bound: bigint, operations: number) =>
      arithmetic(state, bits, bound, operations),
    checkpoint: () => permission(state),
    snapshot: () => snapshot(state),
    finish: () => finish(state),
  });
  issuedBudgets.add(budget);
  return budget;
}

/** Logical limits are local to the invocation. No global cache or clock.
 * Reserved child counters include consumption not yet settled at this level.
 * Storage peak is committed capacity (live local slots + child reservations),
 * not measured heap use. Callers establish arithmetic bounds before work.
 * Cooperative polling cannot interrupt a synchronous bigint operation. */
export function createBudget(limits: Limits, invocation: Invocation): Budget {
  requireInvocation(invocation);
  const owned = readLimits(limits);
  if (rootedInvocations.has(invocation))
    throw new TypeError("Invocation already owns a root budget");
  const budget = handle(newState(owned, invocation));
  rootedInvocations.add(invocation);
  return budget;
}
