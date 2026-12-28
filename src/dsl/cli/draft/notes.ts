import type { RunEvent } from "../../../schema/playwright-run.js";
import type { DraftRules } from "../../../schema/playwright-rules.js";
import { eventTitle, isPageRequest } from "./events.js";
import { actionText, checkText } from "./phrases.js";
import type { EventStep } from "./event-groups.js";
import type { Unit } from "./units.js";

export const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

export function actualText(event: RunEvent, names?: DraftRules["names"]) {
  if (event.action === "see" && event.check?.seen)
    return checkText(event, false, names, true);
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
  const took = tookNote(events);
  if (took) parts.push(took);
  if (parts.length) return parts.join(". ");
}

function tookNote(events: RunEvent[]) {
  const failure = events.find((event) => event.failed);
  if (failure)
    return failure.action === "see" && failure.check?.seen
      ? `Waited ${seconds(failure.duration)}`
      : undefined;
  const start = Math.min(...events.map((event) => event.start));
  const end = Math.max(...events.map((event) => event.start + event.duration));
  const duration = end - start;
  if (duration > 500) return `Took ${seconds(duration)}`;
}

function listed(items: string[], limit: number, separator: string) {
  const more = items.length - limit;
  return more > 0
    ? `${items.slice(0, limit).join(separator)}${separator}${more} more`
    : items.join(separator);
}

function requestsNote(events: RunEvent[], names: DraftRules["names"]) {
  const counts = new Map<string, number>();
  for (const event of events) {
    if (!isPageRequest(event)) continue;
    const { response } = event as Extract<RunEvent, { action: "call" }>;
    const text = `${actionText(event, names)} (${response ?? "no HTTP status"})`;
    counts.set(text, (counts.get(text) ?? 0) + 1);
  }
  const items = [...counts].map(([text, count]) =>
    count > 1 ? `${text} ×${count}` : text,
  );
  if (items.length) return `The page sent ${listed(items, 6, ", ")}`;
}

/** What the box and the arrow have no room for. */
export function stateNote(
  events: RunEvent[],
  units: Unit[],
  checks: string[],
  names: DraftRules["names"],
): string | undefined {
  const test = units.map(({ text, actions }) =>
    actions.length ? `${text} (${actions.join(" → ")})` : text,
  );
  const parts = [
    (units.length > 1 || units[0]?.actions.length) &&
      `Test: ${listed(test, 24, " → ")}`,
    checks.length > 3 && `Checks: ${listed(checks, 24, ", ")}`,
    requestsNote(events, names),
    tookNote(events),
  ].filter((part) => typeof part === "string");
  if (parts.length) return parts.join(". ");
}

export function httpOutcome(event: RunEvent) {
  if (event.action !== "call") return;
  if (event.response !== undefined)
    return event.response < 400 ? "ok" : "failed";
  if (event.failed) return "failed";
}

/** Count checks before removing identical questions from this step's note. */
export function besideNote(
  step: { events: RunEvent[]; note?: string; beside?: number },
  actionFor: (event: RunEvent) => RunEvent | undefined,
  label: (event: RunEvent) => string,
  names: DraftRules["names"],
) {
  const questions = new Set<string>();
  let count = 0;
  for (const check of step.events) {
    const action = actionFor(check);
    if (!action) continue;
    count++;
    questions.add(
      `The check "${label(check)}" ran beside "${actionText(action, names)}". Is an await missing?`,
    );
  }
  if (!count) return;
  step.beside = count;
  const sentences = [...questions].slice(0, 3);
  const more = questions.size - 3;
  if (more > 0)
    sentences.push(
      `and ${more} more ${more === 1 ? "check" : "checks"} ran beside an action.`,
    );
  step.note = (step.note ? step.note + ". " : "") + sentences.join(" ");
}
