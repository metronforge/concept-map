import type { RunEvent } from "../../../../src/schema/playwright-run.js";
import type { DraftRules } from "../../../../src/schema/playwright-rules.js";
import {
  checkedEvents,
  missingEvent,
} from "../../../../src/dsl/cli/draft/events.js";
import {
  authoredSpan,
  matchesAt,
  partitionEvents,
  testActions,
  type EventSpan,
  type EventStep,
} from "../../../../src/dsl/cli/draft/event-groups.js";

type Group = { title: string; box: string };
type Span = EventSpan<Group>;
export type DraftStep = EventStep<Group>;

function explicitGroups(events: RunEvent[], rules: DraftRules, keys: string[]) {
  const actions = testActions(events);
  const occupied = new Set<number>();
  return Object.entries(rules.groups ?? {}).map(
    ([title, { box, events: pattern }]): Span => {
      const rule = `Group ${JSON.stringify(title)}`;
      for (const key of pattern)
        if (!actions.some((event) => event.key === key))
          missingEvent(rule, key, keys);
      const start = actions.findIndex(
        (_, i) =>
          matchesAt(actions, i, pattern) &&
          pattern.every((_, j) => !occupied.has(i + j)),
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

export function groupSteps(events: RunEvent[], rules: DraftRules): DraftStep[] {
  const { visible, keys } = checkedEvents(events, rules);
  const explicit = explicitGroups(visible, rules, keys).sort(
    (a, b) => a.first - b.first,
  );
  return partitionEvents(visible, explicit, (index, limit) => {
    const span = authoredSpan(visible, index, limit);
    return span && { ...span, group: { title: span.group, box: span.group } };
  });
}
