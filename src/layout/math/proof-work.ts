import type { Rational } from "../relations/rational.js";
import type { Budget } from "./budget.js";
import { type Control } from "./resource-values.js";

type Stopped = Exclude<Control<never>, { kind: "allowed" }>;

const stops = new WeakMap<Error, Stopped>();

export function replayStop(error: unknown): Stopped | undefined {
  return error instanceof Error ? stops.get(error) : undefined;
}

export function admit<T>(control: Control<T>): T {
  if (control.kind !== "allowed") {
    const error = new Error("Proof replay unfinished");
    stops.set(error, control);
    throw error;
  }
  return control.value;
}

// Compare with a bounded signed truncation instead of allocating a string or
// copying an oversized operand. Rounding the bound up may stop replay early.
function bits(budget: Budget, value: bigint): number {
  let width = 1;
  for (;;) {
    admit(budget.charge({ work: 1 }));
    admit(budget.arithmetic(width, BigInt(width), 0));
    if (BigInt.asIntN(width, value) === value) return width;
    width = Math.min(Number.MAX_SAFE_INTEGER, width * 2);
  }
}

export function arithmetic(
  budget: Budget,
  terms: readonly Rational[],
  products: number,
  extra: number,
): void {
  let width = 0;
  for (const term of terms) {
    width = Math.max(
      width,
      bits(budget, term.numerator),
      bits(budget, term.denominator),
    );
  }
  admit(
    budget.arithmetic(
      width,
      BigInt(width) * BigInt(products) + BigInt(extra),
      1,
    ),
  );
}
