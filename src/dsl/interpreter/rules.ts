import type { Machine } from "./evaluation.js";
import { because, explain } from "./explain.js";
import { Fault, type Env } from "./values.js";

export class RuleFault extends Fault {}

export function checkRules(machine: Machine, phase = ""): void {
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
        `rule broken${phase}: ${name}${because(explain(machine, body, env))}, ${declared}`,
      );
  }
}
