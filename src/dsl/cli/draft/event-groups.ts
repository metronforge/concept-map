import type { RunEvent } from "../../../schema/playwright-run.js";
import { eventKey, isPageRequest } from "./events.js";

export interface EventSpan<T> {
  first: number;
  last: number;
  group: T;
}

export interface EventStep<T> {
  events: RunEvent[];
  group?: T;
}

export function testActions(events: RunEvent[]) {
  return events.flatMap((event, index) =>
    isPageRequest(event) ? [] : [{ key: eventKey(event), index }],
  );
}

export function matchesAt(
  actions: readonly { key: string }[],
  start: number,
  pattern: readonly string[],
) {
  return pattern.every((key, offset) => actions[start + offset]?.key === key);
}

export function partitionEvents<T>(
  events: RunEvent[],
  spans: EventSpan<T>[],
  implicit?: (index: number, limit: number) => EventSpan<T> | undefined,
): EventStep<T>[] {
  const output: EventStep<T>[] = [];
  const byStart = new Map(spans.map((span) => [span.first, span]));
  let cursor = 0;
  for (let i = 0; i < events.length;) {
    while (spans[cursor] && spans[cursor]!.first < i) cursor++;
    const next = spans[cursor];
    const span =
      next?.first === i
        ? spans[cursor++]
        : implicit?.(i, next?.first ?? events.length);
    if (!span) {
      output.push({ events: [events[i++]!] });
      continue;
    }
    const range = events.slice(i, span.last + 1);
    const members =
      range.length === 1 ? range : range.filter((e) => !isPageRequest(e));
    output.push({ group: span.group, events: members });
    if (range.length > 1) {
      range.forEach((event, offset) => {
        if (!isPageRequest(event)) return;
        const link = byStart.get(i + offset);
        output.push({ events: [event], ...(link && { group: link.group }) });
      });
    }
    i = span.last + 1;
  }
  return output;
}

export function authoredSpan(
  events: RunEvent[],
  first: number,
  limit: number,
): EventSpan<string> | undefined {
  const event = events[first]!;
  const title = event.steps[0];
  if (!title || isPageRequest(event)) return;
  let last = first;
  for (let i = first + 1; i < limit; i++) {
    const next = events[i]!;
    if (isPageRequest(next)) continue;
    if (next.steps[0] !== title || next.group !== event.group) break;
    last = i;
  }
  return { first, last, group: title };
}
