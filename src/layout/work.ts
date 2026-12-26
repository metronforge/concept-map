import { LayoutBudgetError } from "./errors.js";
import type { LayoutOptions } from "./types.js";
import type { AttemptCounter } from "./problem.js";

/** Width of a converging presentation, separate from layout's two-draw request. */
export const narrowWidthEm = Symbol("converging width in em");
export type LayoutPassOptions = LayoutOptions & { [narrowWidthEm]?: number };
export type DrawingOptions = LayoutPassOptions & AttemptCounter;

// Twice the maximum of 483 attempts on the examples, books and sketches,
// rounded up to the next hundred. Every draw and retry borrows this counter.
const DEFAULT_ATTEMPTS = 1_000;

export function layoutWork(
  signal: LayoutOptions["signal"],
  limit = DEFAULT_ATTEMPTS,
) {
  let attempts = 0;
  function check() {
    if (signal?.aborted) {
      const error = new Error("Layout aborted");
      error.name = "AbortError";
      throw error;
    }
  }

  return {
    check,
    attempt() {
      check();
      if (attempts === limit) throw new LayoutBudgetError(limit);
      attempts++;
    },
  };
}
