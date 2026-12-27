import type { RunEvent } from "../../../schema/playwright-run.js";
import type { DraftRules } from "../../../schema/playwright-rules.js";
import { eventKey, isPageRequest, missingEvent } from "./events.js";

interface Span {
  first: number;
  last: number;
  group: { title: string; box: string };
}
export interface DraftStep {
  events: RunEvent[];
  group?: Span["group"];
}

function explicitGroups(events: RunEvent[], rules: DraftRules, keys: string[]) {
  const actions = events.flatMap((event, index) =>
    isPageRequest(event) ? [] : [{ key: eventKey(event), index }],
  );
  const occupied = new Set<number>();
  return Object.entries(rules.groups ?? {}).map(
    ([title, { box, events: pattern }]): Span => {
      const rule = `Group ${JSON.stringify(title)}`;
      for (const key of pattern)
        if (!actions.some((event) => event.key === key))
          missingEvent(rule, key, keys);
      const start = actions.findIndex((_, i) =>
        pattern.every(
          (key, j) => actions[i + j]?.key === key && !occupied.has(i + j),
        ),
      );
      if (start < 0)
        throw new Error(
          `${rule} needs consecutive test actions that belong to no other group.`,
        );
      for (let i = start; i < start + pattern.length; i++) occupied.add(i);
      return {
        first: actions[start]!.index,
        last: actions[start + pattern.length - 1]!.index,
        group: { title, box },
      };
    },
  );
}

function authoredGroup(
  events: RunEvent[],
  first: number,
  limit: number,
): Span | undefined {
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
  return { first, last, group: { title, box: title } };
}

function checkedEvents(events: RunEvent[], rules: DraftRules) {
  const keys = [...new Set(events.map(eventKey))];
  const present = new Set(keys);
  for (const key of rules.hide ?? [])
    if (!present.has(key)) missingEvent("Hide rule", key, keys);
  for (const key of Object.keys(rules.names ?? {}))
    if (!present.has(key)) missingEvent("Name rule", key, keys);
  const hidden = new Set(rules.hide);
  return {
    visible: events.filter((event) => !hidden.has(eventKey(event))),
    keys,
  };
}

export function groupSteps(events: RunEvent[], rules: DraftRules): DraftStep[] {
  const { visible, keys } = checkedEvents(events, rules);
  const explicit = explicitGroups(visible, rules, keys).sort(
    (a, b) => a.first - b.first,
  );
  const output: DraftStep[] = [];
  for (let i = 0; i < visible.length;) {
    const next = explicit[0];
    const span =
      next?.first === i
        ? explicit.shift()
        : authoredGroup(visible, i, next?.first ?? visible.length);
    if (!span) {
      output.push({ events: [visible[i++]!] });
      continue;
    }
    const range = visible.slice(i, span.last + 1);
    output.push({
      group: span.group,
      events: range.filter((e) => !isPageRequest(e)),
    });
    for (const event of range.filter(isPageRequest))
      output.push({ events: [event] });
    i = span.last + 1;
  }
  return output;
}
