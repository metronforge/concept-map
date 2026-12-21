import type { CrossingRefusal, InspectRoutes } from "../same-rank-outcome.js";

/** Inspect the channel proposal first, then fall back to the stretched route. */
export function chooseRoute<T>(
  channel: T | null,
  stretch: () => T,
  inspect: InspectRoutes<T>,
) {
  if (channel !== null) {
    const conflicts = inspect(channel);
    if (conflicts?.length === 0) return { result: channel, conflicts };
  }
  const result = stretch();
  const refusal: CrossingRefusal = {};
  const conflicts = inspect(result, refusal);
  return { result, conflicts, ...refusal };
}
