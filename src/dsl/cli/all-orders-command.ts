import type { CheckOutput } from "./diagnostics.js";
import type { DslError } from "../errors.js";
import type { FlatScenario } from "../program.js";
import { allOrders, ORDER_LIMIT } from "./all-orders.js";
import { endErrors } from "./order-ends.js";
import { loadProgram } from "./read.js";

function report(
  file: string,
  scenario: FlatScenario,
  result: ReturnType<typeof allOrders>,
  output: CheckOutput,
): boolean {
  if (result.failure) {
    const fix = advice(scenario, result.failure.error, result.after);
    output.error(file, result.failure.error, fix);
    const names = result.failure.order.map((index) =>
      JSON.stringify(scenario.steps[index]!.label),
    );
    output.line(`      order: ${names.join(" -> ") || "(start)"}`);
    if (fix) output.line(`      ${fix}`);
    return false;
  }
  const errors = endErrors(scenario, result);
  for (const error of errors) output.error(file, error);
  if (errors.length) return false;
  const labels = new Set(Array.from(result.ends, ({ label }) => label));
  const ends = Array.from(labels, (label) => JSON.stringify(label)).join(", ");
  output.line(
    `ok    ${file}: ${JSON.stringify(scenario.name)}: all orders checked (${result.visited} states); ${labels.size > 1 ? "different ends" : "end"}: ${ends}`,
  );
  return true;
}

/** Two results of a race are often both right, so an end comes before a wait. */
function advice(
  scenario: FlatScenario,
  error: DslError,
  after: ReturnType<typeof allOrders>["after"],
) {
  if (error.code === "ambiguous-refusal") return;
  const wait = afterFix(scenario, after);
  if (error.code !== "no-end") return wait;
  const end = "add an end for this result";
  return wait ? `${end}, or ${wait}` : end;
}

function afterFix(
  scenario: FlatScenario,
  after: ReturnType<typeof allOrders>["after"],
) {
  if (!after) return;
  const step = scenario.steps[after.step]!.label;
  const target = scenario.steps[after.prerequisite]!.label;
  return `${JSON.stringify(step)} needs after ${JSON.stringify(target)}`;
}

export function checkAllOrders(
  files: readonly string[],
  output: CheckOutput,
  budget = ORDER_LIMIT,
): number {
  let failed = false;
  for (const file of files) {
    output.file(file);
    const loaded = output.passes(file, () => {
      const program = loadProgram(file, true);
      for (const scenario of program.scenarios) {
        const passed = output.passes(file, () => {
          const result = allOrders(program, scenario, budget);
          if (!report(file, scenario, result, output)) failed = true;
        });
        failed ||= !passed;
      }
      if (!program.scenarios.length) output.line(`ok    ${file}: no scenarios`);
    });
    failed ||= !loaded;
  }
  return failed ? 1 : 0;
}
