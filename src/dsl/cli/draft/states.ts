import type { RunEvent } from "../../../schema/playwright-run.js";
import type { DraftRules } from "../../../schema/playwright-rules.js";
import { checkedEvents, orderedEvents } from "./events.js";
import { explicitGroups } from "./groups.js";
import { beside } from "./beside.js";
import {
  actionText,
  checkText,
  shorten,
  expectation,
  knownExpectation,
} from "./phrases.js";
import { actualText, stateNote, besideNote } from "./notes.js";
import { after, partsOf, type Part } from "./parts.js";
import { segmentsOf } from "./segments.js";
import { unitReader, type Unit } from "./units.js";

/** One arrow of the drawing and the state of the page where it ends. */
export interface StateStep {
  arrow: string;
  state: string;
  usual: string;
  actual?: string;
  uncertain?: boolean;
  title: string;
  events: RunEvent[];
  note?: string;
  beside?: number;
  failed?: RunEvent;
}

const lastState = "The test ends";

/** Checks that expect different values of one target need the number. */
function severalValues(events: readonly RunEvent[]) {
  const key = (event: RunEvent) =>
    "check" in event && JSON.stringify([event.target, event.check?.is]);
  const several = new Set(
    events
      .filter((event) => "check" in event && (event.check?.value ?? 0) > 1)
      .map(key),
  );
  return (event: RunEvent) => several.has(key(event));
}

/** Display labels can coincide even for different targets or values. */
function identity(event: RunEvent) {
  const check = expectation(event);
  return JSON.stringify([
    event.target,
    event.action === "call" ? event.response : check?.is,
    check?.not,
    check?.property,
    check?.value,
    check?.text,
  ]);
}

/** Only equal sets of known checks can lead back to a box. */
class StateNames {
  private readonly names = new Map<string, { state: string; base: string }>();
  private readonly taken = new Set<string>();
  private previous: string[] = [];
  readonly repeated = new Set<string>();

  state(checks: string[], events: RunEvent[]) {
    const key = JSON.stringify([...new Set(events.map(identity))].sort());
    const known = this.names.get(key);
    const fresh = checks.find((text) => !this.previous.includes(text));
    this.previous = checks;
    if (known) {
      this.repeated.add(known.state);
      if (events.every(knownExpectation)) return { state: known.state };
      const state = this.unused(known.base);
      this.repeated.add(state);
      return { state, uncertain: true };
    }
    const more = checks.length > 1 ? ` +${checks.length - 1}` : "";
    const base = (fresh ?? checks[0]!) + more;
    const state = this.unused(base);
    this.names.set(key, { state, base });
    return { state };
  }

  /** Without a check nothing says that two states are the same. */
  unchecked(text: string) {
    this.previous = [];
    return this.unused(text);
  }

  unused(base: string) {
    let name = base;
    for (let i = 2; this.taken.has(name); i++) name = `${base} (${i})`;
    this.taken.add(name);
    return name;
  }
}

const arrowOf = (units: Unit[]) => {
  if (!units.length) return "start the test";
  const more = units.length > 1 ? ` +${units.length - 1}` : "";
  return shorten(units.at(-1)!.text) + more;
};

function titleOf(checks: string[]) {
  if (checks.length <= 3) return checks.join(", ");
  return `${checks.slice(0, 2).join(", ")} and ${checks.length - 2} more`;
}

function stateStep(
  { units, done, events, reached, times }: Part,
  found: string[],
  assertions: RunEvent[],
  names: StateNames,
  rules: DraftRules,
): StateStep {
  const checks = reached === undefined ? found : [];
  const failed = events.find((event) => event.failed);
  const stop = failed && units.length ? after(units.at(-1)!) : lastState;
  const box = checks.length
    ? names.state(checks, assertions)
    : { state: names.unchecked(reached ?? stop) };
  const note = stateNote(events, done, checks, rules.names);
  return {
    arrow: arrowOf(units) + (times > 1 ? `, ${times} times` : ""),
    ...box,
    usual: box.state,
    title: checks.length ? titleOf(checks) : box.state,
    events,
    ...(note && { note }),
    ...(failed && { failed, actual: actualText(failed, rules.names) }),
  };
}

export function stateSteps(
  events: readonly RunEvent[],
  rules: DraftRules,
): StateStep[] {
  const { visible, keys } = checkedEvents(orderedEvents(events), rules);
  return visibleSteps(visible, rules, keys);
}

export function visibleSteps(
  visible: RunEvent[],
  rules: DraftRules,
  keys: string[],
  matched?: Set<string>,
) {
  const segments = segmentsOf(visible);
  const unitsOf = unitReader(
    segments,
    explicitGroups(visible, rules, keys, matched),
    (event) => actionText(event, rules.names),
  );
  const several = severalValues(visible);
  const names = new StateNames();
  const label = (event: RunEvent) =>
    checkText(event, several(event), rules.names);
  const steps = segments.flatMap((segment) => {
    const checks = [...new Set(segment.checks.map(label))];
    const parts = partsOf(segment, unitsOf(segment)).map((part) =>
      stateStep(part, checks, segment.checks, names, rules),
    );
    const last = parts.at(-1)!;
    if (
      checks.length > 1 &&
      last.failed &&
      segment.checks.includes(last.failed)
    )
      last.state = label(last.failed) + ` +${checks.length - 1}`;
    return parts;
  });
  const actionFor = beside(visible);
  for (const step of steps) besideNote(step, actionFor, label, rules.names);
  return resolveNames(steps, names);
}

// A later visit can turn the failed state into a loop.
function resolveNames(steps: StateStep[], names: StateNames) {
  for (const step of steps) {
    if (step.state === step.usual) continue;
    // The usual name can already be the failed check, with a number.
    step.state =
      names.repeated.has(step.usual) || step.usual.startsWith(step.state + " (")
        ? step.usual
        : names.unused(step.state);
  }
  return steps;
}
