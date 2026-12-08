import {
  allowed,
  exhausted,
  quantity,
  type Control,
} from "./resource-values.js";
import {
  available,
  permission,
  storageAvailable,
  updatePeak,
  type State,
} from "./budget-state.js";

const emptyLease = Object.freeze({
  release: () => false,
  hold: () => {
    throw new TypeError("An empty lease cannot own retained data");
  },
});
const maxArrayLength = 0xffff_ffff;

export interface StorageLease {
  /** Release logical storage after its last use. Cumulative charges stay spent. */
  readonly release: () => boolean;
  /** Attach one payload to this paid lease; release and subtree close clear it. */
  readonly hold: <T>(value: T) => () => T | undefined;
}

export function checkDimension(state: State, dimension: number): Control<void> {
  const size = quantity(dimension);
  const status = permission(state);
  if (status.kind !== "allowed") return status;
  return size > Math.min(maxArrayLength, state.limits.maxDimension)
    ? exhausted("dimension")
    : allowed(undefined);
}

function storageLease(state: State, slots: number): StorageLease {
  let released = false;
  let cell: { value: unknown } | undefined;
  return Object.freeze({
    hold: <T>(value: T) => {
      if (released || state.closed || cell)
        throw new TypeError("Expected an unused live storage lease");
      const owned = { value: value as T | undefined };
      cell = owned;
      (state.retained ??= new Set()).add(cell);
      return () => owned.value;
    },
    release: () => {
      if (released || state.closed) return false;
      released = true;
      if (cell) {
        cell.value = undefined;
        state.retained?.delete(cell);
      }
      state.live -= slots;
      return true;
    },
  });
}

export function allocateAllowed(
  state: State,
  slots: number,
): Control<StorageLease> {
  if (slots > available(state, "allocatedSlots"))
    return exhausted("allocatedSlots");
  if (slots > storageAvailable(state)) return exhausted("storage");
  if (slots === 0) return allowed(emptyLease);
  state.spent.allocatedSlots += slots;
  state.live += slots;
  updatePeak(state);
  return allowed(storageLease(state, slots));
}

export function allocateCells(
  state: State,
  rows: number,
  columns: number,
): Control<StorageLease> {
  const height = quantity(rows);
  const width = quantity(columns);
  const status = permission(state);
  if (status.kind !== "allowed") return status;
  if (
    Math.max(height, width) >
    Math.min(maxArrayLength, state.limits.maxDimension)
  )
    return exhausted("dimension");
  const slots = BigInt(height) * BigInt(width);
  if (slots > BigInt(available(state, "allocatedSlots")))
    return exhausted("allocatedSlots");
  if (slots > BigInt(storageAvailable(state))) return exhausted("storage");
  if (slots > BigInt(maxArrayLength)) return exhausted("dimension");
  return allocateAllowed(state, Number(slots));
}
