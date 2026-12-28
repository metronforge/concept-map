import type { Expr, OpDecl, Step } from "../../ast.js";
import type { FlatScenario, Program } from "../../program.js";
import { closestEvent } from "../draft/events.js";
import { escapedText } from "../draft/names.js";
import { actualText } from "../draft/notes.js";
import type { StateStep } from "../draft/states.js";

interface Transition {
  from: string;
  arrow: string;
  to: string;
  op: string;
}

export interface StateProcess {
  page: string;
  start: string;
  transitions: Transition[];
}

const textOf = (expr?: Expr) =>
  expr?.kind === "string" ? expr.value : undefined;

/** An operation that only writes its second argument into the page. */
function setsState(op: OpDecl | undefined, property: string) {
  const [target, next] = op?.params ?? [];
  const [effect] = op?.effects ?? [];
  return (
    op?.params.length === 2 &&
    op.effects.length === 1 &&
    !op.outcomes.length &&
    effect?.target.join(".") === `${target!.name}.${property}` &&
    effect.value.kind === "name" &&
    effect.value.name === next!.name
  );
}

/** Reads a process that has the form of a draft. Others have no result. */
export function stateProcess(
  program: Program,
  scenario: FlatScenario,
): StateProcess | undefined {
  const [page] = scenario.viewOf ?? [];
  const [initial] = scenario.start;
  const start = textOf(initial?.value);
  if (scenario.view !== "states" || !page || start === undefined) return;
  if (initial!.target[0] !== page || initial!.target.length !== 2) return;
  const property = initial!.target[1]!;
  const transitions: Transition[] = [];
  let from = start;
  for (const { op: name, args } of scenario.steps) {
    const op = program.ops.find((candidate) => candidate.name === name);
    const to = textOf(args[1]);
    if (!setsState(op, property) || to === undefined) return;
    const arrow = program.arrows?.find((style) => style.op === name)?.label;
    transitions.push({ from, arrow: arrow ?? name, to, op: name });
    from = to;
  }
  return { page, start, transitions };
}

export function transitionOf(
  { transitions }: StateProcess,
  from: string,
  step: StateStep,
  stopped: boolean,
) {
  const onward = transitions.filter((known) => known.from === from);
  const exact = onward.find(
    ({ arrow, to }) => arrow === step.arrow && to === step.state,
  );
  if (exact || !stopped) return exact;
  // The run stopped on the way, so its last arrow can be unfinished.
  const same = onward.filter(({ arrow }) => arrow === step.arrow);
  const targets = new Map(
    (same.length ? same : onward).map((known) => [known.op + known.to, known]),
  );
  return targets.size === 1 ? [...targets.values()][0] : undefined;
}

export function problem(process: StateProcess, from: string, step: StateStep) {
  const { transitions } = process;
  const drawn = (key: "from" | "arrow" | "to", text: string) =>
    transitions.some((known) => known[key] === text);
  const quote = (text: string) => JSON.stringify(text);
  const missing = (kind: string, text: string, known: string[]) => {
    const closest = closestEvent(text, new Set(known));
    const hint = closest === undefined ? "" : ` Closest is ${quote(closest)}.`;
    return `the process has no ${kind} ${quote(text)}.${hint}`;
  };
  if (!drawn("arrow", step.arrow))
    return missing(
      "arrow",
      step.arrow,
      transitions.map(({ arrow }) => arrow),
    );
  if (!drawn("to", step.state))
    return missing(
      "state",
      step.state,
      transitions.map(({ to }) => to),
    );
  return `in the process ${quote(step.arrow)} does not lead from ${quote(from)} to ${quote(step.state)}.`;
}

export function replayStep(
  { page }: StateProcess,
  known: Transition,
  step: StateStep,
  scenario: FlatScenario,
): Step {
  const state = JSON.stringify(known.to);
  return {
    kind: "step",
    label: escapedText(known.to === step.state ? step.title : known.to),
    op: known.op,
    args: [
      { kind: "name", name: page, text: page },
      { kind: "string", value: known.to, text: state },
    ],
    ...(step.failed && { actual: actualText(step.failed) }),
    ...(step.note && { note: escapedText(step.note) }),
    span: { ...scenario.span },
  };
}
