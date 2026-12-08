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

const emptyLease = Object.freeze({ release: () => false });
const maxArrayLength = 0xffff_ffff;

export interface StorageLease {
  /** Release logical storage after its last use. Cumulative charges stay spent. */
  readonly release: () => boolean;
}

export function checkDimension(state: State, dimension: number): Control<void> {
  const size = quantity(dimension);
  const status = permission(state);
  if (status.kind !== "allowed") return status;
  return size > Math.min(maxArrayLength, state.limits.maxDimension)
    ? exhausted("dimension")
    : allowed(undefined);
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
