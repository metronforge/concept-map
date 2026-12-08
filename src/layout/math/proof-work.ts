import type { Rational } from "../relations/rational.js";
import type { Budget } from "./budget.js";
import { type Control } from "./resource-values.js";

type Stopped = Exclude<Control<never>, { kind: "allowed" }>;

type ReplayFailure = Stopped | { readonly kind: "execution-error" };
const stops = new WeakMap<Error, ReplayFailure>();

export function replayStop(error: unknown): ReplayFailure | undefined {
  return error instanceof Error ? stops.get(error) : undefined;
}

function fail(status: ReplayFailure): never {
  const error = new Error("Proof replay unfinished");
  stops.set(error, status);
  throw error;
}

export function admit<T>(run: () => Control<T>): T {
  let control: Control<T>;
  try {
    control = run();
  } catch {
    // Only trusted arguments and B calls belong inside the callback. B can
    // throw while reading the caller's cancellation adapter.
    return fail({ kind: "execution-error" });
  }
  if (control.kind !== "allowed") return fail(control);
  return control.value;
}

// Compare with a bounded signed truncation instead of allocating a string or
// copying an oversized operand. Rounding the bound up may stop replay early.
function bits(budget: Budget, value: bigint): number {
  let width = 1;
  for (;;) {
    admit(() => budget.charge({ work: 1 }));
    admit(() => budget.arithmetic(width, BigInt(width), 0));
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
  admit(() =>
    budget.arithmetic(
      width,
      BigInt(width) * BigInt(products) + BigInt(extra),
      1,
    ),
  );
}
