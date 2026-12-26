import type { Expr, OpDecl, Outcome } from "../ast.js";
import type { FlatStep } from "../program.js";
import type { Machine } from "./evaluation.js";
import { because, explain } from "./explain.js";
import { Fault, type Change, type Env, type Val } from "./values.js";

function conjuncts(e: Expr): Expr[] {
  return e.kind === "binary" && e.op === "and"
    ? [...conjuncts(e.left), ...conjuncts(e.right)]
    : [e];
}

function selectOutcome(
  machine: Machine,
  op: OpDecl,
  expected: string | undefined,
  env: Env,
): Outcome | undefined {
  if (op.outcomes.length === 0) {
    if (expected !== undefined)
      throw new Fault("no-outcome", `${op.name} declares no outcomes`);
    return undefined;
  }

  const applicable = op.outcomes.filter(
    (o) => o.when !== undefined && machine.test(o.when, env),
  );
  if (expected !== undefined) {
    const outcome = op.outcomes.find((o) => o.name === expected);
    if (outcome?.when !== undefined && !applicable.includes(outcome)) {
      const actual = applicable.map((o) => o.name).join(" or ") || "no outcome";
      const facts = explain(machine, outcome.when, env);
      throw new Fault(
        "outcome-mismatch",
        `expected outcome ${expected}, but the state gives ${actual}${because(facts)}`,
      );
    }
    if (outcome?.when !== undefined) checkOnlyOutcome(outcome, applicable);
    return outcome;
  }

  return automaticOutcome(op, applicable);
}

/** The author chooses only among outcomes without a condition. */
function checkOnlyOutcome(named: Outcome, applicable: Outcome[]): void {
  if (applicable.length === 1) return;
  const others = applicable.filter((o) => o !== named);
  const names = [named, ...others].map((o) => o.name).join(" and ");
  throw new Fault(
    "ambiguous-outcome",
    `outcomes ${names} apply at the same time`,
    "make their conditions mutually exclusive, or move what they share to requires",
  );
}

function automaticOutcome(
  op: OpDecl,
  applicable: Outcome[],
): Outcome | undefined {
  if (applicable.length === 1) return applicable[0];
  if (applicable.length > 1) {
    const names = applicable.map((o) => o.name).join(", ");
    throw new Fault("outcome-required", `several outcomes apply (${names})`);
  }
  if (op.outcomes.some((o) => o.when === undefined)) {
    throw new Fault(
      "outcome-required",
      `the outcome of ${op.name} is not determined by the state`,
    );
  }
  throw new Fault("no-outcome", `no outcome of ${op.name} applies`);
}

function missingPerformer(machine: Machine, op: OpDecl): Fault {
  const type = op.performer!.type;
  const actor = type.kind === "named" ? type.name : "actor";
  const matches = machine.program.instances.filter(
    ({ type }) => type === actor,
  );
  const fix =
    matches.length === 1
      ? `add "by ${matches[0]!.name}"`
      : `add "by" with an instance of type ${actor}`;
  return new Fault("missing-performer", `${op.name} needs a performer`, fix);
}

/** Executes one operation and returns the chosen outcome and the changes it made. */
export function apply(
  machine: Machine,
  op: OpDecl,
  step: FlatStep,
  args: readonly Val[],
): { outcome?: string; changes: Change[] } {
  const env = machine.bind(op.params, args, op.name);
  if (op.performer) {
    if (step.by === undefined) throw missingPerformer(machine, op);
    const performer = machine.evaluate(
      { kind: "name", name: step.by, text: step.by },
      new Map(),
    );
    machine.conform(performer, op.performer.type, `performer of ${op.name}`);
    env.set(op.performer.name, performer);
  } else if (step.by !== undefined) {
    throw new Fault(
      "unexpected-performer",
      `${op.name} has no performer, but the step names "${step.by}"`,
    );
  }

  checkRequirements(machine, op, env);
  const outcome = selectOutcome(machine, op, step.outcome, env);
  const changes = machine.assign(
    [...op.effects, ...(outcome?.effects ?? [])],
    env,
    "step",
  );
  return { ...(outcome ? { outcome: outcome.name } : {}), changes };
}

function checkRequirements(machine: Machine, op: OpDecl, env: Env): void {
  for (const condition of op.requires) {
    for (const part of conjuncts(condition)) {
      if (!machine.test(part, env)) {
        throw new Fault(
          "precondition-failed",
          `precondition failed: ${part.text}${because(explain(machine, part, env))}`,
        );
      }
    }
  }
}
