import type { Expr, OpDecl } from "../ast.js";
import type { Machine } from "./evaluation.js";
import { because, explain } from "./explain.js";
import { Fault, type Env } from "./values.js";

export function* conditions(requires: readonly Expr[]): Generator<Expr> {
  for (const condition of requires) {
    if (condition.kind === "binary" && condition.op === "and") {
      yield* conditions([condition.left, condition.right]);
    } else {
      yield condition;
    }
  }
}

export function checkRequirements(
  machine: Machine,
  op: OpDecl,
  env: Env,
): void {
  for (const part of conditions(op.requires)) {
    if (!machine.test(part, env)) {
      throw new Fault(
        "precondition-failed",
        `precondition failed: ${part.text}${because(explain(machine, part, env))}`,
      );
    }
  }
}

export function refusedCondition(
  machine: Machine,
  op: OpDecl,
  env: Env,
): string {
  const failed: string[] = [];
  for (const part of conditions(op.requires)) {
    try {
      if (!machine.test(part, env)) failed.push(part.text);
    } catch (error) {
      if (!failed.length || !(error instanceof Fault)) throw error;
    }
  }
  if (failed.length === 1) return failed[0]!;
  if (failed.length > 1) {
    throw new Fault(
      "ambiguous-refusal",
      `${op.name} has several false conditions: ${failed.join("; ")}`,
      "split the attempt so that each step breaks one condition",
    );
  }
  const reason = op.requires.length
    ? "all conditions hold"
    : "it has no requires";
  throw new Fault("not-refused", `${op.name} was not refused: ${reason}`);
}
