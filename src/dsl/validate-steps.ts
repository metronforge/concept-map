import { stepPosition } from "./ast/step-position.js";
import { DslModelError } from "./errors.js";
import { suggest } from "./suggestions.js";
import type { Program, FlatStep } from "./program-types.js";

type Operation = Program["ops"][number];
type Context = { scenario: string; step: string };

export function validateSteps(p: Program): void {
  const ops = new Map(p.ops.map((o) => [o.name, o]));
  for (const scenario of p.scenarios)
    for (const step of scenario.steps)
      validateStep(p, ops, scenario.name, step);
}

function validateStep(
  p: Program,
  ops: ReadonlyMap<string, Operation>,
  scenario: string,
  step: FlatStep,
): void {
  const context = { scenario, step: step.label };
  const op = ops.get(step.op);
  if (!op) {
    const { start, end } = stepPosition(step.span, "op");
    throw new DslModelError(`unknown operation "${step.op}"`, start, context, {
      code: "unknown-operation",
      end,
      fix: suggest(step.op, ops.keys()),
    });
  }
  performer(p, step, op, context);
  if (step.args.length !== op.params.length) {
    throw new DslModelError(
      `${op.name} takes ${op.params.length} argument(s), got ${step.args.length}`,
      step.span,
      context,
      { code: "invalid-arity" },
    );
  }
  outcome(step, op, context);
}

function performer(
  p: Program,
  step: FlatStep,
  op: Operation,
  context: Context,
): void {
  const actor = op.performer?.type;
  if (
    step.by !== undefined &&
    actor?.kind === "named" &&
    !p.instances.some(({ name }) => name === step.by)
  ) {
    const { start, end } = stepPosition(step.span, "by");
    throw new DslModelError(`unknown name "${step.by}"`, start, context, {
      code: "unknown-instance",
      end,
      fix: suggest(
        step.by,
        p.instances
          .filter(({ type }) => type === actor.name)
          .map(({ name }) => name),
      ),
    });
  }
}

function outcome(step: FlatStep, op: Operation, context: Context): void {
  if (
    step.outcome !== undefined &&
    !op.outcomes.some((o) => o.name === step.outcome)
  ) {
    const { start, end } = stepPosition(step.span, "outcome");
    throw new DslModelError(
      `${op.name} has no outcome "${step.outcome}"`,
      start,
      context,
      {
        code: "unknown-outcome",
        end,
        fix: suggest(
          step.outcome,
          op.outcomes.map(({ name }) => name),
        ),
      },
    );
  }
}
