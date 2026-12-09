import * as exact from "../relations/rational.js";
import type { RationalOperations } from "../relations/rational-operations.js";
import type { Budget } from "./budget.js";
import { type Control } from "./resource-values.js";

export type ExecutionBudget = Pick<
  Budget,
  "checkpoint" | "charge" | "checkDimension" | "arithmetic" | "allocate"
>;

export type Unfinished =
  | Exclude<Control<never>, { kind: "allowed" }>
  | {
      readonly kind: "execution-error";
      readonly reason: "budget-operation-threw";
    };

const stops = new WeakSet<object>();

function stop(result: Unfinished): never {
  stops.add(result);
  throw result;
}

/** The supplied operation uses issued B handles and validated scalar arguments.
 * A throwing cancellation observer may escape any checkpoint in that operation. */
export function useBudget<T>(operation: () => Control<T>): T {
  let result: Control<T>;
  try {
    result = operation();
  } catch {
    return stop({ kind: "execution-error", reason: "budget-operation-threw" });
  }
  return result.kind === "allowed" ? result.value : stop(result);
}

export function account<T>(compute: () => T): T | Unfinished {
  try {
    return compute();
  } catch (error: unknown) {
    // Trusted math kernels raise no resource controls themselves.
    if (error && typeof error === "object" && stops.has(error))
      return error as Unfinished;
    throw error;
  }
}

/** Transfer the lease only when constructing the returned value succeeded. */
export function retain<T>(
  budget: ExecutionBudget,
  slots: bigint,
  construct: (release: () => void) => T,
): T {
  const lease = allocation(budget, slots);
  const release = () => {
    lease.release();
  };
  try {
    return construct(release);
  } catch (error) {
    release();
    throw error;
  }
}

export function allocation(budget: ExecutionBudget, slots: bigint) {
  if (slots > BigInt(Number.MAX_SAFE_INTEGER))
    stop({ kind: "exhausted", resource: "allocatedSlots" });
  return useBudget(() => budget.allocate(Number(slots)));
}

// Bound signed inputs before constructing a product, sum, or negation. The
// truncated probe stays small even when a trusted source row has huge terms.
function bits(budget: ExecutionBudget, value: bigint): number {
  let width = 1;
  for (;;) {
    useBudget(() => budget.charge({ work: 1 }));
    useBudget(() => budget.arithmetic(width, BigInt(width), 0));
    if (BigInt.asIntN(width, value) === value) return width;
    width = Math.min(Number.MAX_SAFE_INTEGER, 2 * width);
  }
}

function width(budget: ExecutionBudget, value: exact.Rational) {
  return Math.max(
    bits(budget, value.numerator),
    bits(budget, value.denominator),
  );
}

function affineDot(
  budget: ExecutionBudget,
  add: typeof exact.add,
  multiply: typeof exact.multiply,
  a: readonly exact.Rational[],
  b: readonly exact.Rational[],
) {
  let sum = exact.zero;
  // The affine kernel supplies owned exact vectors. Zero terms leave the
  // canonical sum unchanged. Meter the scan separately from actual arithmetic.
  for (let start = 0; start < a.length; start += 64) {
    const end = Math.min(start + 64, a.length);
    useBudget(() => budget.charge({ work: end - start }));
    for (let i = start; i < end; i++)
      if (a[i].numerator !== 0n && b[i].numerator !== 0n)
        sum = add(sum, multiply(a[i], b[i]));
  }
  return sum;
}

export function budgetedArithmetic(
  budget: ExecutionBudget,
): RationalOperations {
  const binary =
    (operation: typeof exact.add, carry: bigint) =>
    (a: exact.Rational, b: exact.Rational) => {
      const left = width(budget, a);
      const right = width(budget, b);
      useBudget(() =>
        budget.arithmetic(
          Math.max(left, right),
          BigInt(left) + BigInt(right) + carry,
          1,
        ),
      );
      return operation(a, b);
    };
  const add = binary(exact.add, 1n);
  const multiply = binary(exact.multiply, 0n);
  return {
    add,
    multiply,
    dot: (a, b) => affineDot(budget, add, multiply, a, b),
    divide: binary(exact.divide, 0n),
    negate: (a) => {
      const input = width(budget, a);
      useBudget(() => budget.arithmetic(input, BigInt(input) + 1n, 1));
      return exact.negate(a);
    },
  };
}
