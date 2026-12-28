import type { RunEvent } from "../../../schema/playwright-run.js";
import { isPageRequest } from "./events.js";

/** Visible actions are already in start order. Checks are in finish order. */
export function beside(events: RunEvent[]) {
  const actions = events.filter(
    (event) => event.action !== "see" && !isPageRequest(event),
  );
  return (check: RunEvent) => {
    if (check.action !== "see") return;
    // Find the first action strictly after this check started, across steps.
    let low = 0,
      high = actions.length;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (actions[middle]!.start <= check.start) low = middle + 1;
      else high = middle;
    }
    const action = actions[low];
    if (action && check.start + check.duration - action.start >= 2)
      return action;
  };
}
