import type { RunEvent } from "../../../schema/playwright-run.js";
import { eventTitle } from "./events.js";
import type { EventStep } from "./event-groups.js";

export const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

export function actualText(event: RunEvent) {
  const reason =
    event.action === "see"
      ? "Not there"
      : event.action === "call"
        ? "Request did not finish"
        : "Action did not finish";
  return `${reason} after ${seconds(event.duration)}`;
}

function statusNote(event: RunEvent) {
  if (event.action !== "call") return;
  return event.response === undefined
    ? "HTTP status unavailable"
    : `HTTP ${event.response}`;
}

export function stepNote({
  events,
  group,
}: EventStep<unknown>): string | undefined {
  const parts = group
    ? [
        events
          .map((event) => {
            const status = statusNote(event);
            return eventTitle(event) + (status ? ` (${status})` : "");
          })
          .join(", "),
      ]
    : [];
  const status = statusNote(events[0]!);
  if (status && !group) parts.push(status);
  const start = Math.min(...events.map((event) => event.start));
  const end = Math.max(...events.map((event) => event.start + event.duration));
  const duration = end - start;
  if (duration > 500 && !events.some((event) => event.failed))
    parts.push(`Took ${seconds(duration)}`);
  if (parts.length) return parts.join(". ");
}

export function httpOutcome(event: RunEvent) {
  if (event.action !== "call") return;
  if (event.response !== undefined)
    return event.response < 400 ? "ok" : "failed";
  if (event.failed) return "failed";
}
