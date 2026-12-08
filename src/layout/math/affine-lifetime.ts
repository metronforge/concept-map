import type { ExecutionBudget } from "./affine-account.js";
import type { Control } from "./resource-values.js";

export function affineLifetime(release: () => void) {
  let open = true;
  let borrowers = 0;
  return {
    active: () => open,
    close: () => {
      if (!open) return;
      open = false;
      if (borrowers === 0) release();
    },
    borrow: <T>(run: () => T): T => {
      borrowers++;
      try {
        return run();
      } finally {
        borrowers--;
        if (!open && borrowers === 0) release();
      }
    },
  };
}

/** An already-entered B call can poll an adapter. Never use an admission from
 * a poll that disposed a borrowed input, and return any lease it granted. */
export function guardAffineBudget(
  budget: ExecutionBudget,
  active: () => boolean,
): ExecutionBudget {
  const guard = <T>(
    admit: () => Control<T>,
    discard?: (value: T) => void,
  ): Control<T> => {
    if (!active()) return { kind: "closed" };
    const result = admit();
    if (active() || result.kind !== "allowed") return result;
    discard?.(result.value);
    return { kind: "closed" };
  };
  return {
    checkpoint: () => guard(budget.checkpoint),
    charge: (amount) => guard(() => budget.charge(amount)),
    checkDimension: (size) => guard(() => budget.checkDimension(size)),
    arithmetic: (bits, bound, count) =>
      guard(() => budget.arithmetic(bits, bound, count)),
    allocate: (size) =>
      guard(
        () => budget.allocate(size),
        (lease) => lease.release(),
      ),
  };
}
