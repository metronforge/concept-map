import { LayoutBudgetError } from "./errors.js";
import type { ResolvedMap } from "../schema.js";
import type { LayoutOptions } from "./types.js";
import type { AttemptCounter } from "./problem.js";

/** Width of a converging presentation, separate from layout's two-draw request. */
export const narrowWidthEm = Symbol("converging width in em");
/** Takes over the route repair, so that resizing repairs only its last draw. */
export const deferRepair = Symbol("receives the route repair");
export type RouteRepair = () => Promise<ResolvedMap>;
export type LayoutPassOptions = LayoutOptions & {
  [narrowWidthEm]?: number;
  [deferRepair]?: (repair: RouteRepair) => void;
};
export type DrawingOptions = LayoutPassOptions &
  AttemptCounter & {
    reportHintDefects?: boolean;
  };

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

/** An optional search counts its own attempts. It may give up, but it never
 * spends the attempts that a later required placement needs. */
export function optionalWork<T extends DrawingOptions>(
  work: T & Pick<ReturnType<typeof layoutWork>, "check">,
): T & AttemptCounter {
  const { attempt } = layoutWork(undefined);
  return {
    ...work,
    attempt() {
      work.check();
      attempt();
    },
  };
}
