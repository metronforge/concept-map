import type { Expr } from "../ast.js";
import type { Machine } from "./evaluation.js";
import { isRef, show, type Change, type Env, type Val } from "./values.js";

type FactText = (owner: string, property: string, value: Val) => string;
const diagnosticFact: FactText = (owner, property, value) =>
  `${owner}.${property} is ${show(value)}`;

function readFact(
  machine: Machine,
  x: Extract<Expr, { kind: "member" }>,
  env: Env,
  text: FactText,
): string | undefined {
  try {
    const owner = machine.evaluate(x.object, env);
    if (isRef(owner))
      return text(owner.ref, x.property, machine.read(owner.ref, x.property));
  } catch {
    // An unreadable fact adds nothing to the explanation.
  }
}

/**
 * The facts a condition reads, with the instances actually involved:
 * `p.form` becomes "potatoes.form is peeled". Definitions are followed
 * into their bodies. Used only to explain a failure.
 */
export function explain(
  machine: Machine,
  e: Expr,
  env: Env,
  text = diagnosticFact,
  out: string[] = [],
  depth = 0,
): string[] {
  const visit = (x: Expr): void => {
    switch (x.kind) {
      case "member": {
        visit(x.object);
        const fact = readFact(machine, x, env, text);
        if (fact !== undefined && !out.includes(fact)) out.push(fact);
        return;
      }
      case "call":
        x.args.forEach(visit);
        explainCall(machine, x, env, text, out, depth);
        return;
      case "unary":
        visit(x.operand);
        return;
      case "binary":
        visit(x.left);
        visit(x.right);
        return;
      case "set":
        x.items.forEach(visit);
    }
  };
  visit(e);
  return out;
}

/** " (potatoes.form is peeled; …)", at most four facts; empty when none. */
export function because(
  facts: readonly string[],
  changes: readonly Change[] = [],
): string {
  const summary = summarizeFacts(facts, changes);
  return summary ? ` (${summary})` : "";
}

export function summarizeFacts(
  facts: readonly string[],
  changes: readonly Change[] = [],
): string {
  // What has just changed comes first, then what is false: they usually say why
  // a condition failed.
  const rank = (fact: string) =>
    (changes.some((c) => fact.startsWith(`${c.entity}.${c.property} is `))
      ? 2
      : 0) + Number(fact.endsWith(" is false"));
  const ordered = [...facts].sort((a, b) => rank(b) - rank(a));
  const shown = ordered.slice(0, 4).join("; ");
  return shown + (facts.length > 4 ? "; …" : "");
}

function explainCall(
  machine: Machine,
  x: Extract<Expr, { kind: "call" }>,
  env: Env,
  text: FactText,
  out: string[],
  depth: number,
): void {
  const def = machine.program.defines.find((d) => d.name === x.callee);
  if (def && depth < 3) {
    try {
      const args = x.args.map((a) => machine.evaluate(a, env));
      const inner = machine.bind(def.params, args, def.name);
      explain(machine, def.body, inner, text, out, depth + 1);
    } catch {
      // Skip definitions whose arguments cannot be evaluated.
    }
  }
}
