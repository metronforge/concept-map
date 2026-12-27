import type { RunEvent } from "../../../schema/playwright-run.js";

const phrases: Partial<Record<RunEvent["action"], string>> = {
  doubleClick: "double click",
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

export function missingEvent(
  rule: string,
  key: string,
  available: string[],
): never {
  let closest: string | undefined;
  let best = Infinity;
  for (const event of available) {
    const difference = edits(key, event);
    if (difference >= best) continue;
    closest = event;
    best = difference;
  }
  const hint =
    closest === undefined
      ? "The run contains no events."
      : `Closest event is ${JSON.stringify(closest)}.`;
  throw new Error(`${rule} matches no event ${JSON.stringify(key)}. ${hint}`);
}
