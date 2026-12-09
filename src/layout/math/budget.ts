import {
  allocateAllowed,
  allocateCells,
  checkDimension,
  type StorageLease,
} from "./budget-storage.js";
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

export type { StorageLease } from "./budget-storage.js";

type DirectCharges = Omit<Charges, "allocatedSlots" | "arithmetic">;

export interface Budget {
  readonly invocation: Invocation;
  readonly charge: (amount: DirectCharges) => Control<void>;
  /** A successful reservation spends one work unit at this level. */
  readonly reserve: (allocation: Allocation) => Control<Budget>;
  /** Hold the lease until last use, or admit retained results in a surviving budget. */
  readonly allocate: (slots: number) => Control<StorageLease>;
  readonly checkDimension: (dimension: number) => Control<void>;
  readonly allocateCells: (
    rows: number,
    columns: number,
  ) => Control<StorageLease>;
  /** Supply bounds covering all operands and intermediates before executing. */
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
  // Check the overhead without adding to an untrusted safe-integer quantity.
  if (allocation.counters.work >= available(state, "work"))
    return exhausted("work");
  const child = newState(
    Object.freeze({ ...state.limits, ...allocation }),
    state.invocation,
    state,
  );
  for (const key of resourceKeys)
    state.reserved[key] += allocation.counters[key];
  state.spent.work++;
  state.reservedStorage += allocation.storage;
  updatePeak(state);
  state.children.add(child);
  return allowed(handle(child));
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
  // Only this counter has a nonzero request. Recheck its availability
  // after the cancellation observer, which may have settled reservations.
  if (count > available(state, "arithmetic")) return exhausted("arithmetic");
  state.spent.arithmetic += count;
  return allowed(undefined);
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
    charge: (amount: DirectCharges) => {
      const owned = counters(amount);
      if (owned.allocatedSlots || owned.arithmetic)
        throw new TypeError(
          "Use dedicated allocation and arithmetic admission",
        );
      const status = permission(state);
      return status.kind === "allowed" ? chargeAllowed(state, owned) : status;
    },
    reserve: (allocation: Allocation) => reserve(state, allocation),
    allocate: (slots: number) => {
      const size = quantity(slots);
      const status = permission(state);
      return status.kind === "allowed" ? allocateAllowed(state, size) : status;
    },
    checkDimension: (dimension: number) => checkDimension(state, dimension),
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
