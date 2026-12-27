import type { Program } from "../../program.js";
import type { RunEvent } from "../../../schema/playwright-run.js";
import { isPageRequest } from "../draft/events.js";
import {
  authoredSpan,
  partitionEvents,
  type EventSpan,
} from "../draft/event-groups.js";
import { automaticGroup, automaticLink, openedPage } from "./automatic.js";
import type { LinkRule } from "./rules.js";

export function openTargets(
  program: Program,
  events: RunEvent[],
  spans: EventSpan<LinkRule>[],
  visible: RunEvent[],
) {
  const pages = new Set<string>();
  const opens = events.filter(({ action }) => action === "open");
  const explicit = new Map(
    spans
      .filter(({ first, last }) => first === last)
      .map(({ first, group }) => [visible[first], group.step]),
  );
  for (const event of opens) {
    const page = openedPage(program, [event], explicit.get(event));
    if (page) pages.add(page.name);
  }
  for (const event of opens) {
    const step = explicit.get(event);
    const link = step ? { step } : automaticLink(program, event, pages);
    if ("step" in link) {
      const page = openedPage(program, [event], link.step);
      if (page) pages.add(page.name);
    }
  }
  return pages;
}

export function groupedEntries(
  program: Program,
  visible: RunEvent[],
  spans: EventSpan<LinkRule>[],
  pages: ReadonlySet<string>,
) {
  const automatic: EventSpan<LinkRule>[] = [];
  const explicitActions = spans.filter(
    ({ first }) => !isPageRequest(visible[first]!),
  );
  let cursor = 0;
  for (let index = 0; index < visible.length;) {
    const span = authoredSpan(visible, index, visible.length);
    if (!span) {
      index++;
      continue;
    }
    index = span.last + 1;
    while (
      explicitActions[cursor] &&
      explicitActions[cursor]!.last < span.first
    )
      cursor++;
    const explicit = explicitActions[cursor];
    if (explicit && explicit.first <= span.last) continue;
    const step = automaticGroup(program, span.group, pages);
    if (step)
      automatic.push({
        ...span,
        group: { title: span.group, step, automatic: true },
      });
  }
  return partitionEvents(
    visible,
    [...spans, ...automatic].sort((a, b) => a.first - b.first),
  );
}
