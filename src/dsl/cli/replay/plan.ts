import type { FlatScenario, Program } from "../../program.js";
import type { ReplayLinks } from "../../../schema/playwright-links.js";
import type { RunFile } from "../../../schema/playwright-run.js";
import { eventKey, eventTitle, orderedEvents } from "../draft/events.js";
import { escapedText } from "../draft/names.js";
import { eventDescription, type Observed } from "./linked-step.js";
import { planEvents } from "./plan-events.js";
import { linkStates } from "./plan-states.js";
import { stateProcess, type StateProcess } from "./states.js";

function observed(run: RunFile): Observed {
  if (run.status === "skipped" || run.status === "interrupted")
    throw new Error(`cannot replay a ${run.status} test`);
  if (!run.events.length) throw new Error("the run contains no events");
  const events = orderedEvents(run.events);
  if (run.status === "passed") return { events };
  const index = events.findIndex(({ failed }) => failed);
  if (index < 0) return { events, stopped: events.at(-1) };
  return { events: events.slice(0, index + 1), stopped: events[index]! };
}

function planStates(
  process: StateProcess,
  scenario: FlatScenario,
  run: RunFile,
  rules: ReplayLinks,
  { events, stopped }: Observed,
) {
  const plan = linkStates(
    process,
    scenario,
    events,
    rules,
    stopped,
    (event) => {
      const number = run.events.indexOf(event) + 1;
      return { number, text: eventDescription(event, number) };
    },
  );
  const hide = new Set(rules.hide);
  const hidden = events.filter((event) => hide.has(eventKey(event))).length;
  return { ...plan, hidden };
}

export function planReplay(
  program: Program,
  scenario: FlatScenario,
  run: RunFile,
  rules: ReplayLinks,
) {
  const seen = observed(run);
  const { stopped } = seen;
  const process = stateProcess(program, scenario);
  const plan = process
    ? planStates(process, scenario, run, rules, seen)
    : { ...planEvents(program, run, rules, seen), missing: undefined };
  const { steps, problems, hidden, unused } = plan;
  const report = problems.slice(0, 20);
  if (problems.length > 20)
    report.push(`and ${problems.length - 20} more unlinked events`);
  const stopStep = stopped?.failed
    ? steps.find(({ event }) => event === stopped)
    : steps.at(-1);
  return {
    steps,
    missing: plan.missing,
    report,
    hidden,
    unused,
    ...(stopped && {
      stopped: {
        after: !stopped.failed,
        label: stopStep?.step.label ?? escapedText(eventTitle(stopped)),
        description: eventDescription(stopped, run.events.indexOf(stopped) + 1),
      },
    }),
  };
}
