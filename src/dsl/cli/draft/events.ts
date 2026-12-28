import { eventTime, type RunEvent } from "../../../schema/playwright-run.js";

const phrases: Partial<Record<RunEvent["action"], string>> = {
  doubleClick: "double click",
  goBack: "go back",
  goForward: "go forward",
};

export function eventLabel(event: RunEvent) {
  return "path" in event.target ? event.target.path : event.target.label;
}

export function eventKey(event: RunEvent) {
  if (event.action === "call")
    return `${event.target.method} ${event.target.path}`;
  return `${phrases[event.action] ?? event.action} ${eventLabel(event)}`;
}

export function eventTitle(event: RunEvent) {
  const key = eventKey(event);
  return key[0]!.toUpperCase() + key.slice(1);
}

export function isPageRequest(event: RunEvent) {
  return event.action === "call" && event.target.from === "page";
}

function edits(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 0; i < a.length; i++) {
    const next = [i + 1];
    for (let j = 0; j < b.length; j++)
      next.push(
        Math.min(
          next[j]! + 1,
          row[j + 1]! + 1,
          row[j]! + Number(a[i] !== b[j]),
        ),
      );
    row = next;
  }
  return row[b.length]!;
}

export function orderedEvents(events: readonly RunEvent[]) {
  return [...events].sort((a, b) => eventTime(a) - eventTime(b));
}

export function closestEvent(key: string, available: Iterable<string>) {
  let closest: string | undefined;
  let best = Infinity;
  for (const event of available) {
    const difference = edits(key, event);
    if (difference >= best) continue;
    closest = event;
    best = difference;
  }
  return closest;
}

export function missingEvent(
  rule: string,
  key: string,
  available: string[],
): never {
  const closest = closestEvent(key, available);
  const hint =
    closest === undefined
      ? "The run contains no events."
      : `Closest event is ${JSON.stringify(closest)}.`;
  throw new Error(`${rule} matches no event ${JSON.stringify(key)}. ${hint}`);
}

export function checkedEvents(
  events: RunEvent[],
  rules: { hide?: string[]; names?: Record<string, string> },
) {
  const keys = [...new Set(events.map(eventKey))];
  const present = new Set(keys);
  const labels = new Set(events.map(eventLabel));
  for (const key of rules.hide ?? [])
    if (!present.has(key)) missingEvent("Hide rule", key, keys);
  for (const key of Object.keys(rules.names ?? {}))
    if (!present.has(key) && !labels.has(key))
      missingEvent("Name rule", key, keys);
  const hidden = new Set(rules.hide);
  return {
    visible: events.filter((event) => !hidden.has(eventKey(event))),
    keys,
  };
}
