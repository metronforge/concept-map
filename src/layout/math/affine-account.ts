import * as exact from "../relations/rational.js";
import type { RationalOperations } from "../relations/rational-operations.js";
import type { Budget } from "./budget.js";
import { exhausted, type Control } from "./resource-values.js";

export type Unfinished = Exclude<Control<never>, { kind: "allowed" }>;

const stops = new WeakSet<object>();

export function useBudget<T>(result: Control<T>): T {
  if (result.kind === "allowed") return result.value;
  stops.add(result);
  throw result;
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

export function allocation(budget: Budget, slots: bigint) {
  if (slots > BigInt(Number.MAX_SAFE_INTEGER))
    useBudget(exhausted("allocatedSlots"));
  return useBudget(budget.allocate(Number(slots)));
}

// Bound signed inputs before constructing a product, sum, or negation. The
// truncated probe stays small even when a trusted source row has huge terms.
function bits(budget: Budget, value: bigint): number {
  let width = 1;
  for (;;) {
    useBudget(budget.charge({ work: 1 }));
    useBudget(budget.arithmetic(width, BigInt(width), 0));
    if (BigInt.asIntN(width, value) === value) return width;
    width = Math.min(Number.MAX_SAFE_INTEGER, 2 * width);
  }
}

function width(budget: Budget, value: exact.Rational) {
  return Math.max(
    bits(budget, value.numerator),
    bits(budget, value.denominator),
  );
}

export function budgetedArithmetic(budget: Budget): RationalOperations {
  const binary =
    (operation: typeof exact.add, carry: bigint) =>
    (a: exact.Rational, b: exact.Rational) => {
      const left = width(budget, a);
      const right = width(budget, b);
      useBudget(
        budget.arithmetic(
          Math.max(left, right),
          BigInt(left) + BigInt(right) + carry,
          1,
        ),
      );
      return operation(a, b);
    };
  return {
    add: binary(exact.add, 1n),
    multiply: binary(exact.multiply, 0n),
    divide: binary(exact.divide, 0n),
    negate: (a) => {
      const input = width(budget, a);
      useBudget(budget.arithmetic(input, BigInt(input) + 1n, 1));
      return exact.negate(a);
    },
  };
}
