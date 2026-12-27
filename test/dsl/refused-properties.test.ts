import * as fc from "fast-check";
import { expect, test } from "vitest";
import { parse, print, runAll } from "../../src/dsl/index.js";
import { programFromSource } from "../../src/dsl/program.js";
import { declarations } from "./refused-source.js";

const execute = (text: string) => runAll(programFromSource(text));

test("refusals detect removing each guard they exercise", () => {
  fc.assert(
    fc.property(
      fc.array(fc.boolean(), { minLength: 2, maxLength: 4 }),
      (values) => {
        const clauses = values.map((_, i) => `c.p${i}`);
        const program = (conditions: string[]) => `
entity Call { ${values.map((value, i) => `p${i}: boolean = ${value}`).join(" ")} }
call: Call
op run(c: Call) { requires ${conditions.join(" and ")} }
scenario "Call" { step "Call": run(call) refused }
`;
        const count = values.filter((value) => !value).length;
        if (count !== 1) {
          expect(() => execute(program(clauses))).toThrow(
            expect.objectContaining({
              code: count === 0 ? "not-refused" : "ambiguous-refusal",
            }),
          );
          return;
        }
        const failed = clauses[values.indexOf(false)]!;
        expect(execute(program(clauses))[0]!.steps[0]!.refused).toBe(failed);
        expect(() =>
          execute(program(clauses.filter((part) => part !== failed))),
        ).toThrow(expect.objectContaining({ code: "not-refused" }));
      },
    ),
  );
});

const stepAttributes = fc.record({
  refused: fc.boolean(),
  by: fc.boolean(),
  actual: fc.boolean(),
  note: fc.boolean(),
  after: fc.boolean(),
});

function formattingSource(
  attributes: fc.ArbitraryValue<typeof stepAttributes>[],
  gap: string,
): string {
  const steps = attributes.map(({ refused, by, actual, note, after }, i) =>
    [
      `step "${"Label ".repeat(i * 3)}${i}": ${by ? "run" : "inspect"}(deleteCall)`,
      ...(by ? ["by refused"] : []),
      refused ? "refused" : "outcome refused",
      ...(actual ? ['actual "given"'] : []),
      ...(note ? ['note "a note"'] : []),
      ...(after ? ['after "Start"'] : []),
    ].join(gap),
  );
  return (
    declarations +
    `
entity Worker {}
worker: Worker
op inspect(call: Call) { requires call.approved outcome refused }
scenario "Formatting" {
  parallel {
    lane worker { step "Start": inspect(deleteCall) outcome refused }
    lane refused {
      ${steps.join("\n")}
    }
  }
}
`
  );
}

test("formatting refusals is idempotent and preserves compile output apart from positions", () => {
  const compile = (text: string) =>
    JSON.stringify(programFromSource(text), (key, value) =>
      key === "span" ? undefined : value,
    );
  fc.assert(
    fc.property(
      fc.array(stepAttributes, { minLength: 1, maxLength: 8 }),
      fc.constantFrom(" ", "\n", "\n// attribute\n"),
      (attributes, gap) => {
        const text = formattingSource(attributes, gap);
        const formatted = print(parse(text));
        expect(print(parse(formatted))).toBe(formatted);
        expect(compile(formatted)).toBe(compile(text));
      },
    ),
  );
});
