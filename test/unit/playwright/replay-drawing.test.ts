import { expect, test } from "vitest";
import { draw, run } from "./replay-drawing.js";
import { makeDraft } from "../../../src/dsl/cli/draft/process.js";
import { state, visit } from "./draft-cases.js";
const open = visit("open", "/");
const off = state("Save", "toBeDisabled");
const on = state("Save", "toBeEnabled");
const hidden = state("Save", "toBeHidden");
const fill = visit("fill", "Title");
const clear = visit("clear", "Title");
const form = [open, off, fill, on];
const draft = makeDraft(run(form));
test("a draft refusal shows the actual state beside a dashed loop", () => {
  const model = draft.replace(
    "effect target.shows := next",
    "requires false effect target.shows := next",
  );
  const { map, steps } = draw(model, run(form), "Refused: Save is disabled", 1);
  expect(steps[0]).toMatchObject({
    refused: "false",
    actual: "Save is disabled",
  });
  const [loop, actual] = Object.values(map.edges);
  expect(loop).toMatchObject({
    from: loop.to,
    dashed: true,
    label: "open / refused",
  });
  expect(actual).toMatchObject({
    from: loop.to,
    dashed: true,
    label: "actual",
  });
  expect(map.nodes[actual.to]).toMatchObject({
    label: "Save is disabled",
    fail: true,
  });
});

test.each([
  [clear, "clear Title: Save is hidden", "Save is enabled"],
  [visit("click", "Other"), "click Other: Save is hidden", "Save is enabled"],
  [visit("click", "Next"), "click Next: Save is hidden", "Save is shown"],
] as const)(
  "an unknown transition picks a written target for %j",
  (action, actual, label) => {
    const next = visit("click", "Next");
    const model = makeDraft(
      run([
        ...form,
        clear,
        off,
        next,
        state("Save", "toBeVisible"),
        clear,
        off,
        next,
        on,
      ]),
    );
    const { steps, map } = draw(
      model,
      run([open, off, action, hidden]),
      "The process has no such step",
      2,
    );
    expect(steps[1]).toMatchObject({ label, actual });
    expect(map.scenarios[0].steps.at(-1)!.text).toMatch(
      /Expected:\*\* (fill Title|click Next)\./,
    );
  },
);

test("no outgoing step leaves the prefix intact", () => {
  draw(draft, run([...form, clear, off]), "Stopped before Save is disabled", 2);
});

test("a broken rule in a draft stops before the change", () => {
  draw(
    draft.replace("show none", 'show none start { page.shows = "Ready" }') +
      '\nrule safe = page.shows != "Save is enabled"',
    run(form),
    "Stopped before Save is enabled",
    1,
  );
});

test("a draft with several false conditions cannot claim a single refusal", () => {
  draw(
    draft.replace(
      "effect target.shows",
      "requires false and false effect target.shows",
    ),
    run(form),
    "Stopped before Save is disabled",
    0,
  );
});

test("a draft run misses the authored end", () => {
  draw(
    draft,
    run([open, off]),
    "The test finished, but the process did not",
    1,
  );
});
test.each(["failed", "timedOut"] as const)(
  "a %s run can stop after an unfinished draft step",
  (status) => {
    const result = draw(
      draft,
      run([open, off, fill], status),
      "Stopped after Save is enabled",
      2,
      true,
    );
    expect(result.source).not.toContain("actual");
    expect(result.report[1]).toBe(
      'Test failed after event 3 "fill Title" at 0.2 s. The failure itself was not recorded. The process allowed everything before it.',
    );
  },
);

test("an unknown arrow cannot stand in for a refused operation", () => {
  const model = draft.replace(
    "op fillTitle(target: Page, next: text) {",
    "op fillTitle(target: Page, next: text) { requires false",
  );
  const { steps } = draw(
    model,
    run([open, off, clear, hidden]),
    "Stopped before Save is hidden",
    1,
  );
  expect(steps[0].actual).toBeUndefined();
});

test("a draft evaluation fault stops before the first step", () => {
  draw(
    draft.replace(
      "effect target.shows",
      'requires target.shows == "Ready" effect target.shows',
    ),
    run(form),
    "Stopped before Save is disabled",
    0,
  );
});

test("an earlier refusal takes precedence over a later unknown arrow in the drawing", () => {
  const model = draft.replace(
    "effect target.shows",
    "requires false effect target.shows",
  );
  const result = draw(
    model,
    run([open, off, clear, hidden]),
    "Refused: Save is disabled",
    1,
  );
  expect(result.report[0]).toContain("no arrow");
});
