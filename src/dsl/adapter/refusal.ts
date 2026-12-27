import type { StepTrace } from "../interpreter.js";
import { Machine } from "../interpreter/evaluation.js";
import { explain, summarizeFacts } from "../interpreter/explain.js";
import { operationEnv } from "../interpreter/operations.js";
import { conditions } from "../interpreter/requirements.js";
import type { Program } from "../program.js";

export function refusalReason(
  program: Program,
  step: StepTrace,
  factText: NonNullable<Parameters<typeof explain>[3]>,
): string {
  const op = program.ops.find(({ name }) => name === step.op);
  const part =
    op &&
    [...conditions(op.requires)].find(({ text }) => text === step.refused);
  if (!op || !part) return `${step.refused} is false`;

  const machine = new Machine(program, step.state);
  const env = operationEnv(machine, op, step.by, step.args);
  const facts = explain(machine, part, env, factText);
  return summarizeFacts(facts) || `${part.text} is false`;
}
