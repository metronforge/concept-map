import { errorMessages, isDslError } from "../errors.js";
import type { FlatScenario } from "../program.js";
import { allOrders } from "./all-orders.js";
import { loadProgram } from "./read.js";

function report(
  file: string,
  scenario: FlatScenario,
  result: ReturnType<typeof allOrders>,
): boolean {
  if (result.failure) {
    console.log(`FAIL  ${result.failure.error.message}`);
    const names = result.failure.order.map((index) =>
      JSON.stringify(scenario.steps[index]!.label),
    );
    console.log(`      order: ${names.join(" -> ") || "(start)"}`);
    if (result.after) {
      const step = scenario.steps[result.after.step]!.label;
      const target = scenario.steps[result.after.prerequisite]!.label;
      console.log(
        `      ${JSON.stringify(step)} needs after ${JSON.stringify(target)}`,
      );
    }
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
  console.log(
    `ok    ${file}: ${JSON.stringify(scenario.name)}: ${status} (${result.visited} states)${note}`,
  );
  return true;
}

export function checkAllOrders(args: readonly string[]): number | undefined {
  const files = args.filter((arg) => arg !== "--all-orders");
  if (!files.length) return undefined;
  let failed = false;
  for (const file of files) {
    try {
      const program = loadProgram(file, true);
      for (const scenario of program.scenarios)
        if (!report(file, scenario, allOrders(program, scenario)))
          failed = true;
      if (!program.scenarios.length) console.log(`ok    ${file}: no scenarios`);
    } catch (error) {
      if (!isDslError(error)) throw error;
      for (const message of errorMessages(error))
        console.log(`FAIL  ${message}`);
      failed = true;
    }
  }
  return failed ? 1 : 0;
}
