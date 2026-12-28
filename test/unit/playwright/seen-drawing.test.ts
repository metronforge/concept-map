import { expect, test } from "vitest";
import { makeDraft } from "../../../src/dsl/cli/draft/process.js";
import { makeReplay } from "../../../src/dsl/cli/replay/replay.js";
import { programFromSource } from "../../../src/dsl/program.js";
import { state, visit } from "./draft-cases.js";
import { run } from "./replay-drawing.js";
import { eventProcess } from "./event-process/process.js";

const first = state("First", "toBeHidden");
const second = state("Second", "toBeVisible");
const click = visit("click", "Next");
const failed = {
  ...second,
  failed: true,
  duration: 3000,
  check: { ...second.check!, seen: "opposite" as const },
};

test("the drawing distinguishes missing, opposite, observed and unknown values", () => {
  const names = { "see Second": "Role" };
  const draft = (check: NonNullable<typeof second.check>) =>
    makeDraft(run([{ ...failed, check }], "failed"), { names });
  expect(draft({ is: "toHaveText", seen: "missing" })).toContain(
    'actual "Role is not found" note "Waited 3.0 s"',
  );
  expect(draft({ is: "toHaveText", seen: "opposite" })).toContain(
    'actual "Role does not have the expected text"',
  );
  expect(draft({ is: "toBeDisabled", seen: "opposite", not: true })).toContain(
    'actual "Role is disabled"',
  );
  expect(
    draft({ is: "toHaveCount", seen: "opposite", seenText: "4" }),
  ).toContain('actual "Role: count 4"');
  expect(
    draft({
      is: "toHaveText",
      seen: "opposite",
      seenText: "Guest 12345678-abcd-abcd-abcd-123456789abc",
    }),
  ).toContain('actual "Role: Guest"');
  expect(
    draft({ is: "toHaveText", seen: "opposite", seenText: "a".repeat(80) }),
  ).toContain('actual "Role: ' + "a".repeat(59) + '…"');
  expect(draft({ is: "toBeVisible" })).toContain(
    'actual "Not there after 3.0 s"',
  );
});

test("a failed check names the wanted state unless the same checks repeat", () => {
  const once = run([first, failed], "failed");
  expect(makeDraft(once)).toContain('end "Expected: Second is shown +1"');
  const twice = run([first, second, click, first, failed], "failed");
  expect(
    makeDraft(twice).match(/\(page, "First is hidden \+1"\)/g),
  ).toHaveLength(2);
});

test("replay accepts both names on drafts and keeps the observation on written processes", () => {
  const passed = run([first, second]);
  for (const seen of ["opposite", undefined] as const) {
    const later = run(
      [first, { ...failed, check: { ...failed.check, seen } }],
      "failed",
    );
    const actual = seen
      ? 'actual "Second is hidden" note "Waited 3.0 s"'
      : 'actual "Not there after 3.0 s"';
    for (const source of [
      makeDraft(passed),
      makeDraft(later),
      eventProcess(passed),
    ]) {
      const replay = makeReplay(
        programFromSource(source),
        later,
        {},
        "test.cmp",
      );
      expect(replay.ok, replay.report.join("\n")).toBe(true);
      expect(replay.source).toContain(actual);
    }
  }
});

test("the usual target wins when both draft targets are possible", () => {
  const start = state("Home", "toBeVisible");
  const back = visit("click", "Back");
  const model = run([
    start,
    click,
    second,
    state("Other", "toBeHidden"),
    back,
    start,
    click,
    first,
    second,
  ]);
  const later = run([start, click, first, failed], "failed");
  const names = { Second: "Status" };
  const source = makeDraft(model, { names });
  const result = makeReplay(
    programFromSource(source),
    later,
    { names },
    "test.cmp",
  );
  expect(result.source).toContain('actual "Status is hidden"');
  expect(result.source).toContain('clickNext(page, "First is hidden +1")');
});
