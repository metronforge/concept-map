import type { Step } from "../../ast.js";
import { isDslError, diagnosticDetails } from "../../errors.js";
import { parse } from "../../parser.js";
import type { ReplayLinks } from "../../../schema/playwright-links.js";
import type { RunEvent } from "../../../schema/playwright-run.js";
import { eventKey, missingEvent } from "../draft/events.js";
import {
  matchesAt,
  testActions,
  type EventSpan,
} from "../draft/event-groups.js";

export interface LinkRule {
  title: string;
  step: Step;
  status?: Record<string, string>;
}

function readCall(title: string, call: string): Step {
  try {
    const ast = parse(`scenario "Link" { step "Link": ${call}\n}`);
    const scenario = ast.scenarios[0];
    const step = scenario?.items[0];
    const extra = Object.entries(ast).some(
      ([name, value]) =>
        name !== "scenarios" && Array.isArray(value) && value.length > 0,
    );
    if (
      !step ||
      step.kind !== "step" ||
      extra ||
      ast.scenarios.length !== 1 ||
      scenario.items.length !== 1 ||
      scenario.ends.length ||
      scenario.start.length ||
      step.outcome ||
      step.refused ||
      step.note ||
      step.actual ||
      step.after
    )
      throw new Error(
        "expected a single call with only arguments and an optional performer",
      );
    return step;
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    const message = isDslError(error)
      ? diagnosticDetails(error).message
      : error.message;
    throw new Error(
      `Link rule ${JSON.stringify(title)} has an invalid call: ${message}`,
    );
  }
}

function occurrences(
  events: RunEvent[],
  actions: ReturnType<typeof testActions>,
  pattern: string[],
): number[][] {
  if (pattern.length === 1)
    return events.flatMap((event, index) =>
      eventKey(event) === pattern[0] ? [[index]] : [],
    );
  return actions.flatMap((_, index) =>
    matchesAt(actions, index, pattern)
      ? [actions.slice(index, index + pattern.length).map(({ index }) => index)]
      : [],
  );
}

export function linkedSpans(
  events: RunEvent[],
  rules: ReplayLinks,
  keys: string[],
) {
  const actions = testActions(events);
  const spans: EventSpan<LinkRule>[] = [];
  const claimed = new Map<number, string>();
  for (const [title, rule] of Object.entries(rules.steps ?? {})) {
    const group = {
      title,
      step: readCall(title, rule.call),
      status: rule.status,
    };
    const matches = occurrences(events, actions, rule.events);
    if (!matches.length) {
      const available = new Set(events.map(eventKey));
      const missing = rule.events.find((key) => !available.has(key));
      if (missing)
        missingEvent(`Link rule ${JSON.stringify(title)}`, missing, keys);
      throw new Error(
        `Link rule ${JSON.stringify(title)} matches no consecutive test actions.`,
      );
    }
    for (const indexes of matches) {
      for (const index of indexes) {
        const previous = claimed.get(index);
        if (previous !== undefined)
          throw new Error(
            `Event ${JSON.stringify(eventKey(events[index]!))} at ${events[index]!.start} ms is claimed by ${JSON.stringify(previous)} and ${JSON.stringify(title)}.`,
          );
        claimed.set(index, title);
      }
      spans.push({ first: indexes[0]!, last: indexes.at(-1)!, group });
    }
  }
  return spans.sort((a, b) => a.first - b.first);
}

export function ruleOutcome(rule: LinkRule, events: RunEvent[]) {
  const response = events.findLast(
    (event) => event.action === "call",
  )?.response;
  if (response === undefined || !rule.status) return {};
  const status =
    rule.status[String(response)] ??
    rule.status[`${Math.floor(response / 100)}xx`];
  if (!status) return {};
  if (status === "refused") return { refused: true as const };
  return { outcome: status.slice("outcome ".length) };
}
