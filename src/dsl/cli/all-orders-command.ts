import type { CheckOutput } from "./diagnostics.js";
import type { FlatScenario } from "../program.js";
import { allOrders } from "./all-orders.js";
import { loadProgram } from "./read.js";

function report(
  file: string,
  scenario: FlatScenario,
  result: ReturnType<typeof allOrders>,
  output: CheckOutput,
): boolean {
  if (result.failure) {
    const fix = afterFix(scenario, result.after);
    output.error(file, result.failure.error, fix);
    const names = result.failure.order.map((index) =>
      JSON.stringify(scenario.steps[index]!.label),
    );
    output.line(`      order: ${names.join(" -> ") || "(start)"}`);
    if (fix) output.line(`      ${fix}`);
    return false;
  }
  const status = result.complete
    ? "all orders checked"
    : "not all orders checked";
  const ends = [...result.ends].map((end) => JSON.stringify(end)).join(", ");
  const note =
    result.ends.size > 1
      ? `; different ends: ${ends}`
      : ends
        ? `; end: ${ends}`
        : "";
  output.line(
    `ok    ${file}: ${JSON.stringify(scenario.name)}: ${status} (${result.visited} states)${note}`,
  );
  return true;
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
): number {
  let failed = false;
  for (const file of files) {
    output.file(file);
    const loaded = output.passes(file, () => {
      const program = loadProgram(file, true);
      for (const scenario of program.scenarios) {
        const passed = output.passes(file, () => {
          if (!report(file, scenario, allOrders(program, scenario), output))
            failed = true;
        });
        failed ||= !passed;
      }
      if (!program.scenarios.length) output.line(`ok    ${file}: no scenarios`);
    });
    failed ||= !loaded;
  }
  return failed ? 1 : 0;
}
