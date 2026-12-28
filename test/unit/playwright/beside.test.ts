import { expect, test } from "vitest";
import { stateSteps } from "../../../src/dsl/cli/draft/states.js";
import type { RunEvent } from "../../../src/schema/playwright-run.js";
import { calls, state, visit } from "./draft-cases.js";

const check = { ...state("Lock", "toBeHidden"), start: 10, duration: 10 };
const click = { ...visit("click", "Arrow"), start: 18 };
const page = { ...calls[0]!, start: 16 };
const direct = {
  ...page,
  target: { method: "GET", path: "/reset", from: "test" as const },
};
const note = (events: RunEvent[], hide: string[] = []) =>
  stateSteps(events, { hide })
    .map((step) => step.note)
    .filter((note) => note !== undefined)
    .join(" ");
const question =
  'The check "Lock is hidden" ran beside "click Arrow". Is an await missing?';

test("requires a later action with at least two milliseconds left on the check", () => {
  for (const start of [18, 17])
    expect(note([check, { ...click, start }])).toBe(question);
  for (const start of [19, 20, 10, 9])
    expect(note([check, { ...click, start }])).toBe("");
});

test("includes requests by the test and actions in hooks but excludes page requests and checks", () => {
  expect(note([check, page, direct])).toContain('ran beside "GET /reset"');
  expect(note([check, { ...click, hook: true }])).toBe(question);
  expect(note([check, page, { ...check, start: 12 }])).not.toContain(
    "ran beside",
  );
});

test("uses the first visible action, even when it belongs to an earlier step", () => {
  const first = { ...visit("click", "First"), start: 13 };
  const middle = { ...state("Middle", "toBeVisible"), start: 13, duration: 2 };
  const list = [click, check, middle, first];
  const steps = stateSteps(list, {});
  expect(steps[0].note).toBeUndefined();
  expect(steps[1].note).toBe(question.replace("Arrow", "First"));
  expect(note(list, ["click First"])).toBe(question);
  expect(note(list, ["see Lock"])).not.toContain("ran beside");
  expect(note([check, click], ["click Arrow"])).not.toContain("ran beside");
});
