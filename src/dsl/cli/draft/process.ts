import {
  eventTime,
  type RunEvent,
  type RunFile,
} from "../../../schema/playwright-run.js";
import type { DraftRules } from "../../../schema/playwright-rules.js";
import { parse } from "../../parser.js";
import { print } from "../../print/index.js";
import { eventLabel, eventTitle, isPageRequest } from "./events.js";
import { groupSteps, type DraftStep } from "./groups.js";
import { boxLabel, dslText, Model } from "./model.js";

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

function actual(event: RunEvent) {
  const reason =
    event.action === "see"
      ? "Not there"
      : event.action === "call"
        ? "Request did not finish"
        : "Action did not finish";
  return `actual ${dslText(`${reason} after ${seconds(event.duration)}`)}`;
}

function statusNote(event: RunEvent) {
  if (event.action !== "call") return;
  return event.response === undefined
    ? "HTTP status unavailable"
    : `HTTP ${event.response}`;
}

function stepNote({ events, group }: DraftStep): string | undefined {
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
  const start = Math.min(...events.map((event) => event.start));
  const end = Math.max(...events.map((event) => event.start + event.duration));
  const duration = end - start;
  if (duration > 500 && !events.some((event) => event.failed))
    parts.push(`Took ${seconds(duration)}`);
  if (parts.length) return `note ${dslText(parts.join(". "))}`;
}

function httpOutcome(event: RunEvent) {
  if (event.action !== "call") return;
  if (event.response !== undefined)
    return event.response < 400 ? "ok" : "failed";
  if (event.failed) return "failed";
}

function stepSource(model: Model, step: DraftStep, rules: DraftRules) {
  const event = step.events[0]!;
  for (const member of step.events)
    if (member.action === "open") model.setPage(boxLabel(member, rules));
  const test = () => model.box("Test", "Test");
  const actor = isPageRequest(event) ? model.page() : test();
  const group = step.group;
  const outcome = group ? undefined : httpOutcome(event);
  const groupOp =
    group && model.operation(group.title, "Group", actor.entity, false, true);
  const target = group
    ? model.box("Group", group.box)
    : model.target(event, rules);
  const op =
    groupOp ||
    model.operation(
      event.action,
      target.entity,
      actor.entity,
      outcome !== undefined,
    );
  const failure = step.events.find(({ failed }) => failed);
  return [
    `step ${dslText(step.group?.title ?? eventTitle(event))}: ${op}(${target.name}) by ${actor.name}`,
    outcome && `outcome ${outcome}`,
    failure && actual(failure),
    stepNote(step),
  ]
    .filter(Boolean)
    .join(" ");
}

export function makeDraft(run: RunFile, rules: DraftRules = {}): string {
  const comment = [
    `// Playwright test ${dslText(run.title)} (${run.status}). Values are left out. Add requires and rule as needed.`,
    ...(!run.pageRequests
      ? [
          "// Page requests were not recorded. Enable the recordRequests fixture to include them.",
        ]
      : []),
  ];
  const ordered = [...run.events].sort((a, b) => eventTime(a) - eventTime(b));
  const groups = groupSteps(ordered, rules);
  if (!groups.length)
    return [...comment, "// No test events to draw.", ""].join("\n");
  const model = new Model();
  const steps = groups.map((step) => stepSource(model, step, rules));
  const last = groups
    .flatMap(({ events }) => events)
    .findLast(({ action }) => action === "see");
  const end = last ? `See ${eventLabel(last)}` : "Page is open";
  const endLabel = run.status === "passed" ? end : `Expected: ${end}`;
  return print(
    parse(
      [
        ...comment,
        ...model.declarations(),
        `scenario ${dslText(run.title)} {`,
        ...steps,
        `end ${dslText(endLabel)} { true }`,
        "}",
        "",
      ].join("\n"),
    ),
  );
}
