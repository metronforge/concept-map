import type { EndDecl } from "../ast.js";
import { DslScenarioError } from "../errors.js";
import { reachedEnd, withContext } from "../interpreter.js";
import type { FlatScenario } from "../program.js";
import type { State } from "../interpreter/values.js";
import type { OrderMachine } from "./order-state.js";

/** The declared end that a finished order stops at: the first that matches. */
export function finalEnd(
  machine: OrderMachine,
  scenario: FlatScenario,
  state: State,
): EndDecl {
  machine.restore(state);
  return withContext(scenario, undefined, () => {
    const label = reachedEnd(machine, scenario);
    // Ends may share a label, so the label alone does not name the end.
    const end = scenario.ends.find(
      (end) =>
        end.label === label &&
        end.conditions.every((condition) => machine.test(condition, new Map())),
    );
    if (end) return end;
    throw new DslScenarioError(
      scenario.name,
      undefined,
      "no end state declared",
      scenario.span,
      { code: "no-end" },
    );
  });
}

/** What an order check without a violation still has to report. */
export function endErrors(
  scenario: FlatScenario,
  result: {
    complete: boolean;
    visited: number;
    ends: ReadonlySet<EndDecl>;
  },
): DslScenarioError[] {
  if (!result.complete)
    return [
      new DslScenarioError(
        scenario.name,
        undefined,
        `not all orders checked (${result.visited} states)`,
        scenario.span,
        { code: "orders-incomplete" },
      ),
    ];
  return scenario.ends
    .filter((end) => !result.ends.has(end))
    .map(
      (end) =>
        new DslScenarioError(
          scenario.name,
          undefined,
          `no order ends at ${JSON.stringify(end.label)}`,
          end.span,
          { code: "unreachable-end" },
        ),
    );
}
