import type { InstanceDecl, Step } from "../../ast.js";
import type { Program } from "../../program.js";
import type { ReplayLinks } from "../../../schema/playwright-links.js";
import type { RunEvent, RunFile } from "../../../schema/playwright-run.js";
import {
  checkedEvents,
  closestEvent,
  eventKey,
  eventLabel,
} from "../draft/events.js";
import type { EventStep } from "../draft/event-groups.js";
import { escapedText } from "../draft/names.js";
import { actualText, stepNote } from "../draft/notes.js";
import { automaticLink, openedPage } from "./automatic.js";
import { groupedEntries, openTargets } from "./groups.js";
import {
  eventDescription,
  type LinkedStep,
  type Observed,
} from "./linked-step.js";
import { linkedSpans, ruleOutcome, type LinkRule } from "./rules.js";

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
  const outcome = entry.group && ruleOutcome(entry.group, entry.events);
  const note = stepNote({ events: entry.events, group });
  return {
    ...step,
    ...outcome,
    label: escapedText(entry.group?.title ?? step.label),
    ...(failed &&
      !outcome?.refused && { actual: escapedText(actualText(failed)) }),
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

/** Links each event, or group of events, to a call of an operation. */
export function planEvents(
  program: Program,
  run: RunFile,
  rules: ReplayLinks,
  { events, stopped }: Observed,
) {
  if (rules.names || rules.groups)
    throw new Error(
      "`names` and `groups` work only with a process that shows the states of a page, as a draft does.",
    );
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
  return {
    steps,
    problems,
    hidden: events.length - visible.length,
    unused: unused + unusedHides,
  };
}
