/** The values of a scenario's variables while its flow plays. Every answer is
 * computed from the hops, so going back or replaying needs no stored state. */
import type { SourceMap } from "../schema.js";

/** The parts both source and resolved scenarios have. */
type Scenario = Pick<
  SourceMap["scenarios"][number],
  "variables" | "flow" | "steps"
>;
type Hop = NonNullable<Scenario["flow"]>[number];
export type VariableValue = NonNullable<Hop["set"]>[string];

/** Hops [from, to) of the flow: the part whose changes are shown. */
export interface HopSpan {
  from: number;
  to: number;
}

/** One declared variable after the last hop of a span. */
export interface VariableRow {
  name: string;
  /** Missing until a hop sets the variable. */
  value?: VariableValue;
  /** The span ended with another value than it started with. */
  changed: boolean;
  /** The value before the span; only on a changed row that had one. */
  previous?: VariableValue;
}

/** The fold of the first `count` hops. */
function valuesAfter(flow: readonly Hop[], count: number) {
  const values = new Map<string, VariableValue>();
  for (const { set } of flow.slice(0, count))
    for (const [name, value] of Object.entries(set ?? {}))
      values.set(name, value);
  return values;
}

function same(a: VariableValue | undefined, b: VariableValue): boolean {
  if (!Array.isArray(a) || !Array.isArray(b)) return a === b;
  return a.length === b.length && a.every((item, i) => item === b[i]);
}

/** The hops a step plays. When the flow returns to a step, its last visit
 * counts. A step without hops changes nothing and keeps the values reached by
 * the steps before it. */
export function stepSpan(
  { flow = [], steps }: Scenario,
  step: number,
): HopSpan {
  const order = new Map(steps.map(({ id }, i) => [id, i]));
  const at = flow.map((hop) => order.get(hop.step)!);
  const last = at.lastIndexOf(step);
  if (last < 0) {
    const reached = at.findLastIndex((other) => other < step) + 1;
    return { from: reached, to: reached };
  }
  let from = last;
  while (from > 0 && at[from - 1] === step) from--;
  return { from, to: last + 1 };
}

/** One row per declared variable, in declared order, after hop `to`. */
export function variableRows(
  { variables = [], flow = [] }: Scenario,
  { from, to }: HopSpan,
): VariableRow[] {
  const before = valuesAfter(flow, from);
  const after = valuesAfter(flow, to);
  return variables.map((name) => {
    const value = after.get(name);
    if (value === undefined) return { name, changed: false };
    const previous = before.get(name);
    if (same(previous, value)) return { name, value, changed: false };
    return previous === undefined
      ? { name, value, changed: true }
      : { name, value, changed: true, previous };
  });
}
