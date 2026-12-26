import { expect, test } from "vitest";
import { isDslError } from "../../src/dsl/errors.js";
import { runAll } from "../../src/dsl/interpreter.js";
import { programFromSource } from "../../src/dsl/program.js";

const vote = (step: string, yes: boolean, no: boolean) => `
entity Vote { yes: boolean = ${yes}  no: boolean = ${no}  done: boolean = false }
v: Vote
op decide(v: Vote) {
  outcome commit when v.yes { effect v.done := true }
  outcome abort when v.no
  outcome stop when v.yes and v.no
  outcome wait
}
scenario "Decide" { step "Decide": decide(v)${step} }
`;

function failure(source: string) {
  try {
    runAll(programFromSource(source, "vote.cmp"));
  } catch (error) {
    if (isDslError(error)) return error;
    throw error;
  }
  return undefined;
}

const outcome = (source: string) =>
  runAll(programFromSource(source))[0]!.steps[0]!.outcome;

test("a named outcome is refused when another one is true as well", () => {
  const source = vote(" outcome commit", true, true).replace(/.*stop.*\n/, "");
  const error = failure(source);
  expect(error?.code).toBe("ambiguous-outcome");
  expect(error?.message).toBe(
    'vote.cmp:9:21: scenario "Decide", step "Decide": outcomes commit and abort apply at the same time',
  );
  expect(error?.fix).toBe(
    "make their conditions mutually exclusive, or move what they share to requires",
  );
});

test("the error names every outcome that is true, the named one first", () => {
  expect(failure(vote(" outcome abort", true, true))?.message).toContain(
    "outcomes abort and commit and stop apply at the same time",
  );
});

test("a named outcome that alone is true is accepted", () => {
  expect(outcome(vote(" outcome commit", true, false))).toBe("commit");
});

test("the author still chooses an outcome without a condition", () => {
  expect(outcome(vote(" outcome wait", false, false))).toBe("wait");
  expect(outcome(vote(" outcome wait", true, false))).toBe("wait");
  expect(outcome(vote(" outcome wait", true, true))).toBe("wait");
});

test("the other outcome errors stay as they are", () => {
  expect(failure(vote("", true, true))?.code).toBe("outcome-required");
  expect(failure(vote("", false, false))?.code).toBe("outcome-required");
  const mismatch = failure(vote(" outcome abort", true, false));
  expect(mismatch?.code).toBe("outcome-mismatch");
  expect(mismatch?.message).toContain(
    "expected outcome abort, but the state gives commit",
  );
});
