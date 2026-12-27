import type { InstanceDecl, Step } from "../../ast.js";
import type { Program } from "../../program.js";
import type { ReplayLinks } from "../../../schema/playwright-links.js";
import type { RunEvent, RunFile } from "../../../schema/playwright-run.js";
import {
  checkedEvents,
  closestEvent,
  eventKey,
  eventLabel,
  eventTitle,
  orderedEvents,
} from "../draft/events.js";
import type { EventStep } from "../draft/event-groups.js";
import { escapedText } from "../draft/names.js";
import { actualText, seconds, stepNote } from "../draft/notes.js";
import { automaticLink, openedPage } from "./automatic.js";
import { groupedEntries, openTargets } from "./groups.js";
import { linkedSpans, ruleOutcome, type LinkRule } from "./rules.js";

export interface LinkedStep {
  step: Step;
  event: RunEvent;
  number: number;
  rule?: string;
}

export function eventDescription(event: RunEvent, number: number) {
  return `event ${number} ${JSON.stringify(eventKey(event))} at ${seconds(event.start)}`;
}

function observed(run: RunFile) {
  if (run.status === "skipped" || run.status === "interrupted")
    throw new Error(`cannot replay a ${run.status} test`);
  if (!run.events.length) throw new Error("the run contains no events");
  const events = orderedEvents(run.events);
  if (run.status === "passed") return { events };
  const index = events.findIndex(({ failed }) => failed);
  if (index < 0)
    throw new Error("the test failed without a recorded failed event");
  return { events: events.slice(0, index + 1), stopped: events[index]! };
}

function unlinked(
  program: Program,
  event: RunEvent,
  number: number,
  ambiguous: boolean,
) {
  const context = eventDescription(event, number);
  if (ambiguous)
    return `FAIL  ${context}: automatic link is ambiguous. Add an explicit link.`;
  const nearest = closestEvent(
    eventLabel(event),
    program.instances.map(({ name, label }) => label ?? name),
  );
  const hint =
    nearest === undefined
      ? ""
      : ` Closest name in the process is ${JSON.stringify(nearest)}.`;
  return `FAIL  ${context}: no link.${hint}`;
}

function decorate(step: Step, entry: EventStep<LinkRule>): Step {
  const failed = entry.events.find((event) => event.failed);
  const group = entry.events.length > 1 ? entry.group : undefined;
  const note = stepNote({ events: entry.events, group });
  return {
    ...step,
    ...(entry.group && ruleOutcome(entry.group, entry.events)),
    label: escapedText(entry.group?.title ?? step.label),
    ...(failed && { actual: actualText(failed) }),
    ...(note && { note: escapedText(note) }),
    span: { ...step.span },
  };
}

function linkEntries(
  program: Program,
  entries: EventStep<LinkRule>[],
  numbers: Map<RunEvent, number>,
  pages: Set<string>,
) {
  let page: InstanceDecl | undefined;
  const steps: LinkedStep[] = [];
  const problems: string[] = [];
  for (const entry of entries) {
    const first = entry.events[0]!;
    const event = entry.events.find(({ failed }) => failed) ?? first;
    const link = entry.group ?? automaticLink(program, first, pages, page);
    if ("ambiguous" in link) {
      problems.push(
        unlinked(program, event, numbers.get(event)!, link.ambiguous),
      );
      continue;
    }
    const step = decorate(link.step, entry);
    page =
      openedPage(
        program,
        entry.events,
        entry.group?.automatic ? undefined : step,
      ) ?? page;
    if (page) pages.add(page.name);
    steps.push({
      step,
      event,
      number: numbers.get(event)!,
      ...(entry.group && !entry.group.automatic && { rule: entry.group.title }),
    });
  }
  return { steps, problems };
}

function selectEvents(
  events: RunEvent[],
  rules: ReplayLinks,
  stopped: boolean,
) {
  const present = new Set(events.map(eventKey));
  const hide = stopped
    ? rules.hide?.filter((key) => present.has(key))
    : rules.hide;
  return {
    ...checkedEvents(events, { hide }),
    unused: (rules.hide?.length ?? 0) - (hide?.length ?? 0),
  };
}

export function planReplay(program: Program, run: RunFile, rules: ReplayLinks) {
  const { events, stopped } = observed(run);
  const {
    visible,
    keys,
    unused: unusedHides,
  } = selectEvents(events, rules, !!stopped);
  const numbers = new Map(run.events.map((event, i) => [event, i + 1]));
  const { spans, unused } = linkedSpans(
    program,
    visible,
    rules,
    keys,
    !!stopped,
  );
  const pages = openTargets(program, events, spans, visible);
  const entries = groupedEntries(program, visible, spans, pages);
  const { steps, problems } = linkEntries(program, entries, numbers, pages);
  const report = problems.slice(0, 20);
  if (problems.length > 20)
    report.push(`and ${problems.length - 20} more unlinked events`);
  const stopStep = stopped && steps.find(({ event }) => event === stopped);
  return {
    steps,
    report,
    hidden: events.length - visible.length,
    unused: unused + unusedHides,
    ...(stopped && {
      stopped: {
        label: stopStep?.step.label ?? escapedText(eventTitle(stopped)),
        description: eventDescription(stopped, numbers.get(stopped)!),
      },
    }),
  };
}
