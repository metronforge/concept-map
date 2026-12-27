import type { RunFile } from "../../../schema/playwright-run.js";
import type { DraftRules } from "../../../schema/playwright-rules.js";
import { parse } from "../../parser.js";
import { print } from "../../print/index.js";
import {
  eventLabel,
  eventTitle,
  isPageRequest,
  orderedEvents,
} from "./events.js";
import { groupSteps, type DraftStep } from "./groups.js";
import { boxLabel, Model } from "./model.js";
import { dslText } from "./names.js";
import { actualText, httpOutcome, stepNote } from "./notes.js";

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
  const note = stepNote(step);
  return [
    `step ${dslText(step.group?.title ?? eventTitle(event))}: ${op}(${target.name}) by ${actor.name}`,
    outcome && `outcome ${outcome}`,
    failure && `actual ${dslText(actualText(failure))}`,
    note && `note ${dslText(note)}`,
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
  const groups = groupSteps(orderedEvents(run.events), rules);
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
