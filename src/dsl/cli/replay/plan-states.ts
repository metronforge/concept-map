import type { FlatScenario } from "../../program.js";
import type { ReplayLinks } from "../../../schema/playwright-links.js";
import type { DraftRules } from "../../../schema/playwright-rules.js";
import type { RunEvent } from "../../../schema/playwright-run.js";
import { eventKey, eventLabel } from "../draft/events.js";
import { stateSteps } from "../draft/states.js";
import type { LinkedStep } from "./linked-step.js";
import {
  missingStep,
  problem,
  replayStep,
  transitionOf,
  type StateProcess,
} from "./states.js";

const select = <T>(
  record: Record<string, T> = {},
  keep: (key: string, value: T) => boolean,
) =>
  Object.fromEntries(
    Object.entries(record).filter(([key, value]) => keep(key, value)),
  );

/** A stopped run lacks the events after the stop. Their rules are unused. */
function usedRules(events: RunEvent[], rules: ReplayLinks): DraftRules {
  const keys = new Set(events.map(eventKey));
  const labels = new Set(events.map(eventLabel));
  return {
    hide: (rules.hide ?? []).filter((key) => keys.has(key)),
    names: select(rules.names, (key) => keys.has(key) || labels.has(key)),
    groups: select(rules.groups, (_, group) =>
      group.events.every((key) => keys.has(key)),
    ),
  };
}

const size = ({ hide, names, groups }: DraftRules) =>
  (hide?.length ?? 0) +
  Object.keys(names ?? {}).length +
  Object.keys(groups ?? {}).length;

/** Follows the arrows of the process with the steps that a draft of the run has. */
export function linkStates(
  process: StateProcess,
  scenario: FlatScenario,
  events: RunEvent[],
  links: ReplayLinks,
  stopped: RunEvent | undefined,
  describe: (event: RunEvent) => { number: number; text: string },
) {
  if (links.steps)
    throw new Error(
      "This process shows the states of a page. Replay links its steps by itself, so remove `steps` from the rules.",
    );
  const { steps: _, ...all } = links;
  const rules = stopped ? usedRules(events, links) : all;
  const steps: LinkedStep[] = [];
  let from = process.start;
  for (const step of stateSteps(events, rules)) {
    const event = step.failed ?? step.events[0]!;
    const { number, text } = describe(event);
    const last = stopped !== undefined && step.events.includes(stopped);
    const known = transitionOf(process, from, step, last);
    if (!known)
      return {
        steps,
        unused: 0,
        missing: missingStep(process, from, step, scenario),
        problems: [`FAIL  ${text}: ${problem(process, from, step)}`],
      };
    steps.push({
      state: step.state,
      step: replayStep(process, known, step, scenario),
      event,
      number,
    });
    from = known.to;
  }
  return { steps, problems: [], unused: size(all) - size(rules) };
}
