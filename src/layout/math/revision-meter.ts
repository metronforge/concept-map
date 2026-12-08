import type { Budget, StorageLease } from "./budget.js";
import { exhausted, type Control } from "./resource-values.js";
import type { ExactRational } from "./values.js";

type Denied = Exclude<Control<never>, { kind: "allowed" }>;

const stoppedEdits = new WeakMap<object, Denied>();

export function requireAllowance<T>(status: Control<T>): T {
  if (status.kind !== "allowed") {
    const stop = {};
    stoppedEdits.set(stop, status);
    throw stop;
  }
  return status.value;
}

/** Meter both the reconstruction input and the F constructor's owned copy. */
export function scratch(budget: Budget, leases: StorageLease[]) {
  return (slots: number, booleanNodes = 0) => {
    requireAllowance(budget.charge({ work: slots, booleanNodes }));
    leases.push(requireAllowance(budget.allocate(slots)));
  };
}

export type Meter = ReturnType<typeof scratch>;

// Observing a trusted F operand need not allocate its full binary rendering.
function admittedWidth(budget: Budget, value: bigint): number {
  let width = 1;
  for (;;) {
    requireAllowance(budget.charge({ work: 1 }));
    requireAllowance(budget.arithmetic(width, BigInt(width), 0));
    const truncated =
      value < 0n ? BigInt.asIntN(width, value) : BigInt.asUintN(width, value);
    if (truncated === value) return width;
    if (width > Number.MAX_SAFE_INTEGER / 2)
      requireAllowance(exhausted("bits"));
    width *= 2;
  }
}

export function accountScalar(budget: Budget, value: ExactRational) {
  const bits = Math.max(
    admittedWidth(budget, value.numerator),
    admittedWidth(budget, value.denominator),
  );
  // Two divisions follow Euclid. At most two remainder steps halve
  // the smaller operand, so twice the bit length plus three suffices.
  const operations = BigInt(bits) * 2n + 3n;
  if (operations > BigInt(Number.MAX_SAFE_INTEGER))
    requireAllowance(exhausted("arithmetic"));
  requireAllowance(budget.arithmetic(bits, BigInt(bits), Number(operations)));
}

export function stoppedEdit(error: unknown): Denied | undefined {
  if (typeof error === "object" && error !== null)
    return stoppedEdits.get(error);
}
