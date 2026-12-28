import type { RunEvent } from "../../../schema/playwright-run.js";
import type { DraftRules } from "../../../schema/playwright-rules.js";
import { missingEvent } from "./events.js";
import { matchesAt, testActions } from "./event-groups.js";

/** The events that each group of the rules covers. */
export function explicitGroups(
  events: RunEvent[],
  rules: DraftRules,
  keys: string[],
) {
  const actions = testActions(events);
  const titles = new Map<RunEvent, string>();
  for (const [title, { events: pattern }] of Object.entries(
    rules.groups ?? {},
  )) {
    const rule = `Group ${JSON.stringify(title)}`;
    for (const key of pattern)
      if (!actions.some((event) => event.key === key))
        missingEvent(rule, key, keys);
    const members = (start: number) =>
      actions
        .slice(start, start + pattern.length)
        .map(({ index }) => events[index]!);
    const start = actions.findIndex(
      (_, i) =>
        matchesAt(actions, i, pattern) &&
        members(i).every((event) => !titles.has(event)),
    );
    if (start < 0)
      throw new Error(
        `${rule} needs consecutive test actions that belong to no other group.`,
      );
    for (const event of members(start)) titles.set(event, title);
  }
  return titles;
}
