import type { Machine } from "./evaluation.js";
import { because, explain } from "./explain.js";
import { Fault, type Change, type Env } from "./values.js";

export class RuleFault extends Fault {}

/** `changes` are those of the step that has just run. */
export function checkRules(
  machine: Machine,
  phase = "",
  changes: readonly Change[] = [],
): void {
  if (!machine.program.rules) return;
  const env: Env = new Map();
  for (const { name, body, span } of machine.program.rules) {
    const declared = `declared at ${span.file}:${span.line}:${span.column}`;
    let holds: boolean;
    try {
      holds = machine.test(body, env);
    } catch (error) {
      if (!(error instanceof Fault)) throw error;
      throw new RuleFault(
        error.code,
        `rule ${name}${phase}: ${error.message}, ${declared}`,
        error.fix,
      );
    }
    if (!holds)
      throw new RuleFault(
        "rule-broken",
        `rule broken${phase}: ${name}${because(explain(machine, body, env), changes)}, ${declared}`,
      );
  }
}
