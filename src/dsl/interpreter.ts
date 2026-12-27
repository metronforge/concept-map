import { DslScenarioError } from "./errors.js";
import { Machine } from "./interpreter/evaluation.js";
import { because, explain } from "./interpreter/explain.js";
import { checkRules } from "./interpreter/rules.js";
import { apply } from "./interpreter/operations.js";
import { checkStart } from "./interpreter/start.js";
import {
  Fault,
  type State,
  type StepTrace,
  type Trace,
} from "./interpreter/values.js";
import { executionOrder } from "./lanes.js";
import type { FlatScenario, FlatStep, Program } from "./program.js";

export {
  implicitValue,
  type Change,
  type State,
  type StepTrace,
  type Trace,
  type Val,
} from "./interpreter/values.js";

export function initialize(machine: Machine, scenario: FlatScenario): State {
  const { program } = machine;
  // Property defaults first, then the scenario's own start values.
  const defaults = program.instances.flatMap((i) => {
    const entity = program.entities.find((e) => e.name === i.type);
    return (entity?.properties ?? []).flatMap((p) =>
      p.default === undefined
        ? []
        : [{ target: [i.name, p.name], value: p.default, span: i.span }],
    );
  });
  machine.assign(defaults, new Map());
  checkStart(machine, scenario.start);
  machine.assign(scenario.start, new Map(), "start");
  checkRules(machine, " at the start");
  return machine.snapshot();
}

export function runStep(
  machine: Machine,
  step: FlatStep,
  index: number,
): StepTrace {
  if (
    step.lane !== undefined &&
    step.by !== undefined &&
    step.by !== step.lane
  ) {
    throw new Fault(
      "wrong-lane",
      `the step is in lane ${step.lane} but is performed by ${step.by}`,
    );
  }
  const op = machine.program.ops.find((o) => o.name === step.op)!;
  const args = step.args.map((a) => machine.evaluate(a, new Map()));
  const { outcome, refused, changes } = apply(machine, op, step, args);
  checkRules(machine, "", changes);
  return {
    index,
    label: step.label,
    ...(step.lane !== undefined ? { lane: step.lane } : {}),
    op: step.op,
    args,
    ...(step.by !== undefined ? { by: step.by } : {}),
    ...(outcome !== undefined ? { outcome } : {}),
    ...(refused !== undefined ? { refused } : {}),
    ...(op.details !== undefined ? { details: op.details } : {}),
    ...(step.actual !== undefined ? { actual: step.actual } : {}),
    ...(step.note !== undefined ? { note: step.note } : {}),
    changes,
    state: machine.snapshot(),
  };
}

export function reachedEnd(
  machine: Machine,
  scenario: FlatScenario,
): string | undefined {
  if (scenario.ends.length === 0) return undefined;
  const end = scenario.ends.find((e) =>
    e.conditions.every((c) => machine.test(c, new Map())),
  );
  if (end !== undefined) return end.label;

  const labels = scenario.ends.map((e) => `"${e.label}"`).join(", ");
  const facts = scenario.ends.flatMap((e) =>
    e.conditions.flatMap((c) => explain(machine, c, new Map())),
  );
  throw new DslScenarioError(
    scenario.name,
    undefined,
    `no end state reached (declared: ${labels})${because([...new Set(facts)])}`,
    scenario.span,
    { code: "no-end" },
  );
}

export function withContext<T>(
  scenario: FlatScenario,
  step: FlatStep | undefined,
  run: () => T,
): T {
  try {
    return run();
  } catch (error) {
    if (error instanceof Fault) throw scenarioFault(scenario, step, error);
    throw error;
  }
}

export function scenarioFault(
  scenario: FlatScenario,
  step: FlatStep | undefined,
  error: Fault,
): DslScenarioError {
  return new DslScenarioError(
    scenario.name,
    step?.label,
    error.message,
    error.span ?? step?.span ?? scenario.span,
    { code: error.code, fix: error.fix },
  );
}

/** Runs one scenario. Throws DslScenarioError when a step cannot be executed.
 * @beta
 * @experimental
 */
export function runScenario(program: Program, scenario: FlatScenario): Trace {
  const machine = new Machine(program);
  const start = withContext(scenario, undefined, () =>
    initialize(machine, scenario),
  );
  const steps: StepTrace[] = [];
  for (const step of executionOrder(scenario)) {
    steps.push(
      withContext(scenario, step, () => runStep(machine, step, steps.length)),
    );
  }
  const end = withContext(scenario, undefined, () =>
    reachedEnd(machine, scenario),
  );
  return {
    scenario: scenario.name,
    ...(scenario.view !== undefined ? { view: scenario.view } : {}),
    ...(scenario.viewOf !== undefined ? { viewOf: scenario.viewOf } : {}),
    ...(scenario.show !== undefined ? { show: scenario.show } : {}),
    start,
    steps,
    ...(end !== undefined ? { end } : {}),
  };
}

/** @beta @experimental */
export function runAll(program: Program): Trace[] {
  return program.scenarios.map((s) => runScenario(program, s));
}
