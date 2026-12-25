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
      throw new Fault(`${op.name} declares no outcomes`);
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
        `expected outcome ${expected}, but the state gives ${actual}${because(facts)}`,
      );
    }
    return outcome;
  }

  return automaticOutcome(op, applicable);
}

function automaticOutcome(
  op: OpDecl,
  applicable: Outcome[],
): Outcome | undefined {
  if (applicable.length === 1) return applicable[0];
  if (applicable.length > 1) {
    const names = applicable.map((o) => o.name).join(", ");
    throw new Fault(
      `several outcomes apply (${names}); name one with "outcome"`,
    );
  }
  if (op.outcomes.some((o) => o.when === undefined)) {
    throw new Fault(
      `the outcome of ${op.name} is not determined by the state; name one with "outcome"`,
    );
  }
  throw new Fault(`no outcome of ${op.name} applies`);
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
    if (step.by === undefined) {
      const type = op.performer.type;
      const actor = type.kind === "named" ? type.name : "actor";
      throw new Fault(`${op.name} needs a performer: add "by <${actor}>"`);
    }
    const performer = machine.evaluate(
      { kind: "name", name: step.by, text: step.by },
      new Map(),
    );
    machine.conform(performer, op.performer.type, `performer of ${op.name}`);
    env.set(op.performer.name, performer);
  } else if (step.by !== undefined) {
    throw new Fault(
      `${op.name} has no performer, but the step names "${step.by}"`,
    );
  }

  checkRequirements(machine, op, env);
  const outcome = selectOutcome(machine, op, step.outcome, env);
  const changes = machine.assign(
    [...op.effects, ...(outcome?.effects ?? [])],
    env,
  );
  return { ...(outcome ? { outcome: outcome.name } : {}), changes };
}

function checkRequirements(machine: Machine, op: OpDecl, env: Env): void {
  for (const condition of op.requires) {
    for (const part of conjuncts(condition)) {
      if (!machine.test(part, env)) {
        throw new Fault(
          `precondition failed: ${part.text}${because(explain(machine, part, env))}`,
        );
      }
    }
  }
}
