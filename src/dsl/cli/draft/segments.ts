import type { RunEvent } from "../../../schema/playwright-run.js";
import { isPageRequest } from "./events.js";

/** Actions of the test, then the checks that say where they have led. */
export interface Segment {
  events: RunEvent[];
  actions: RunEvent[];
  checks: RunEvent[];
}

const isNamedCheck = (event: RunEvent) =>
  event.action === "see" &&
  (event.check !== undefined || event.target.label !== "Result");

/** A test of an API often checks plain values. Its responses say more. */
function answers(events: readonly RunEvent[]) {
  if (events.some(isNamedCheck)) return () => false;
  return (event: RunEvent) =>
    event.action === "call" &&
    event.target.from === "test" &&
    event.response !== undefined;
}

export function segmentsOf(events: readonly RunEvent[]): Segment[] {
  const isAnswer = answers(events);
  const segments: Segment[] = [];
  const next = () => {
    const segment = { events: [], actions: [], checks: [] };
    segments.push(segment);
    return segment;
  };
  let current: Segment | undefined;
  for (const event of events) {
    const action = event.action !== "see" && !isPageRequest(event);
    if (!current || (action && current.checks.length)) current = next();
    current.events.push(event);
    if (action) current.actions.push(event);
    if (isNamedCheck(event) || isAnswer(event)) current.checks.push(event);
  }
  return segments;
}
