import type { HermiteArithmetic } from "../relations/integer-hermite.js";
import { add, multiply, ratio, type Rational } from "../relations/rational.js";
import type { Budget, StorageLease } from "./budget.js";
import { admit, arithmetic } from "./proof-work.js";
import { exhausted } from "./resource-values.js";

const integer = (numerator: bigint) => ({ numerator, denominator: 1n });

export function gridArithmetic(budget: Budget) {
  const binary =
    (run: (a: bigint, b: bigint) => bigint, products: number, extra = 0) =>
    (a: bigint, b: bigint) => {
      arithmetic(budget, [integer(a), integer(b)], products, extra);
      return run(a, b);
    };
  const int: HermiteArithmetic = {
    add: binary((a, b) => a + b, 1, 1),
    subtract: binary((a, b) => a - b, 1, 1),
    multiply: binary((a, b) => a * b, 2),
    divide: binary((a, b) => a / b, 1, 1),
    remainder: binary((a, b) => a % b, 1),
    negate(a) {
      arithmetic(budget, [integer(a)], 1, 1);
      return -a;
    },
  };
  return {
    int,
    work(count: number) {
      admit(() => budget.charge({ work: count }));
    },
    sum(a: Rational, b: Rational) {
      arithmetic(budget, [a, b], 2, 1);
      return add(a, b);
    },
    product(a: Rational, b: Rational) {
      arithmetic(budget, [a, b], 2, 0);
      return multiply(a, b);
    },
    fraction(numerator: bigint, denominator: bigint) {
      arithmetic(budget, [{ numerator, denominator }], 1, 1);
      return ratio(numerator, denominator);
    },
  };
}

export type GridArithmetic = ReturnType<typeof gridArithmetic>;

export function gridStorage(budget: Budget, slots: bigint): StorageLease {
  return admit<StorageLease>(() =>
    slots > BigInt(Number.MAX_SAFE_INTEGER)
      ? exhausted("allocatedSlots")
      : budget.allocate(Number(slots)),
  );
}

export function integerDot(
  op: HermiteArithmetic,
  left: readonly bigint[],
  right: readonly bigint[],
): bigint {
  let sum = 0n;
  for (const [i, value] of left.entries())
    sum = op.add(sum, op.multiply(value, right[i]!));
  return sum;
}
