import fc from "fast-check";
import { expect, test } from "vitest";
import { allOrders } from "../../src/dsl/cli/all-orders.js";
import { runScenario } from "../../src/dsl/interpreter.js";
import { programFromSource } from "../../src/dsl/program.js";

function* merge(lanes: readonly (readonly number[])[]): Generator<number[]> {
  if (lanes.every((lane) => !lane.length)) {
    yield [];
    return;
  }
  for (const [index, lane] of lanes.entries()) {
    if (!lane.length) continue;
    const remaining = lanes.map((other, position) =>
      index === position ? other.slice(1) : other,
    );
    for (const rest of merge(remaining)) yield [lane[0]!, ...rest];
  }
}

function source(lengths: number[], needs: number): string {
  const declarations = lengths
    .map((_, index) => `a${index}: Worker`)
    .join("\n");
  const lanes = lengths.map(
    (length, index) => `lane a${index} {
    ${Array.from(
      { length },
      (_, step) =>
        `step "${index}-${step}": ${(step + index) % 2 ? "spend" : "earn"}(a0)`,
    ).join("\n")}
  }`,
  );
  return `
entity Worker { count: number = ${needs} }
${declarations}
op spend(w: Worker) { requires w.count > 0 effect w.count := w.count - 1 }
op earn(w: Worker) { effect w.count := w.count + 1 }
scenario "Work" {
  parallel { ${lanes.join("\n")} }
  end "Empty" { a0.count == 0 }
  end "Leftover" { a0.count > 0 }
}`;
}

test("state merging agrees with plain enumeration on small parallel programs", () => {
  fc.assert(
    fc.property(
      fc.array(fc.integer({ min: 1, max: 3 }), { minLength: 2, maxLength: 3 }),
      fc.integer({ min: 0, max: 2 }),
      (lengths, initial) => {
        const program = programFromSource(source(lengths, initial));
        const scenario = program.scenarios[0]!;
        const lanes = lengths.map((_, index) =>
          scenario.steps.flatMap((step, id) =>
            step.lane === `a${index}` ? [id] : [],
          ),
        );
        const retained = { ...scenario, order: [{ lanes }] };
        const expected = new Set<string>();
        const failed: number[] = [];
        for (const order of merge(lanes)) {
          try {
            expected.add(
              runScenario(program, {
                ...scenario,
                steps: order.map((id) => scenario.steps[id]!),
              }).end!,
            );
          } catch (error) {
            const step = (error as { data?: { step?: string } }).data?.step;
            failed.push(
              step === undefined
                ? order.length
                : order.findIndex((id) => scenario.steps[id]!.label === step) +
                    1,
            );
          }
        }
        const checked = allOrders(program, retained);
        if (failed.length)
          expect(checked.failure?.order.length).toBe(Math.min(...failed));
        else {
          expect(checked.complete).toBe(true);
          expect(new Set([...checked.ends].map((end) => end.label))).toEqual(
            expected,
          );
        }
      },
    ),
    { numRuns: 75, seed: 551 },
  );
});
