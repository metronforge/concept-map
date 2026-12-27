import { expect, test } from "vitest";
import { parse, runAll } from "../../src/dsl/index.js";
import { programFromSource } from "../../src/dsl/program.js";

import { source } from "./refused-source.js";

const execute = (text: string) => runAll(programFromSource(text));

test("records one false condition, with no effects or outcome", () => {
  const program = programFromSource(source());
  expect(program.scenarios[0]!.steps[0]).toHaveProperty("refused", true);
  const [trace] = runAll(program);
  expect(trace!.steps[0]).toMatchObject({
    refused: "call.approved",
    changes: [],
    state: trace!.start,
  });
  expect(trace!.steps[0]).not.toHaveProperty("outcome");
  expect(trace!.end).toBe("Unchanged");
});

test("skips unreadable outcomes and leaves the state for a later step", () => {
  const text = source()
    .replace(
      "outcome refused when a.owner != none",
      "outcome refused when a.owner.done",
    )
    .replace(
      'scenario "Call"',
      'op verify(c: Call) { requires not c.done }\nscenario "Call"',
    )
    .replace(
      'end "Unchanged"',
      'step "Verify": verify(deleteCall)\n  end "Unchanged"',
    );
  const [trace] = execute(text);
  expect(trace!.steps[1]).toMatchObject({ state: trace!.start, changes: [] });
  expect(trace!.steps[1]).not.toHaveProperty("refused");
});

test.each(["outcome refused refused", "refused outcome refused"])(
  "rejects the combined attributes %s",
  (attributes) => {
    expect(() =>
      parse(source().replace("by refused refused", "by refused " + attributes)),
    ).toThrow(/either outcome or refused/);
  },
);

test.each(["refused by refused", 'by refused note "note" refused'])(
  "rejects a refusal in the wrong position (%s)",
  (attributes) => {
    expect(() =>
      parse(source().replace("by refused refused", attributes)),
    ).toThrow();
  },
);

test.each([
  ["requires call.done == false", "not-refused", /run.*all conditions/],
  ["", "not-refused", /run.*no requires/],
  [
    "requires call.approved and call.done",
    "ambiguous-refusal",
    /call.approved.*call.done/,
  ],
  ["requires a.owner.done and call.approved", "unset-value", /a.owner is none/],
  [
    "requires a.owner != none and a.owner.done and call.approved",
    "ambiguous-refusal",
    /a.owner != none.*call.approved/,
  ],
] as const)("reports %s in condition order", (requirements, code, message) => {
  const text = source().replace(
    "requires call.approved and call.done == false",
    requirements,
  );
  expect(() => execute(text)).toThrow(
    expect.objectContaining({
      code,
      message: expect.stringMatching(message),
      ...(code === "ambiguous-refusal" && {
        fix: expect.stringMatching(/split.*each step/),
      }),
    }),
  );
});

test("skips an unreadable condition after the first false condition", () => {
  const text = source().replace(
    "requires call.approved and call.done == false",
    "requires a.owner != none requires a.owner.done",
  );
  expect(execute(text)[0]!.steps[0]!.refused).toBe("a.owner != none");
});

test.each([
  ["run() by refused refused", "invalid-arity"],
  ["run(refused) by refused refused", "invalid-type"],
  ["run(deleteCall) refused", "missing-performer"],
  ["run(deleteCall) by deleteCall refused", "invalid-type"],
  ["run(deleteCall) by absent refused", "unknown-instance"],
] as const)("keeps the call error for %s", (call, code) => {
  expect(() =>
    execute(source().replace("run(deleteCall) by refused refused", call)),
  ).toThrow(expect.objectContaining({ code }));
});

test("keeps refused usable as a type, property, instance, operation, parameter and outcome name", () => {
  const text = `
entity Call { refused: boolean = false }
call: Call
op refused(refused: Call) { outcome refused when not refused.refused }
scenario "refused" { step "refused": refused(call) outcome refused }
`;
  expect(execute(text)[0]!.steps[0]!.outcome).toBe("refused");
  expect(
    execute(
      text
        .replaceAll("Call", "refused")
        .replace("op refused(", "op run(")
        .replace(": refused(call)", ": run(call)"),
    )[0]!.steps[0]!.outcome,
  ).toBe("refused");
  expect(
    execute(
      text
        .replace("op refused(", "op run(")
        .replace(": refused(call)", ": run(refused)")
        .replace("call: Call", "refused: Call"),
    )[0]!.steps[0]!.outcome,
  ).toBe("refused");
});
