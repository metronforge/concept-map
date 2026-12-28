import { loadProgram } from "../../../src/dsl/index.js";
import * as fc from "fast-check";
import { expect, test } from "vitest";
import { makeDraft } from "../../../src/dsl/cli/draft/process.js";
import { makeReplay } from "../../../src/dsl/cli/replay/replay.js";
import { programFromSource } from "../../../src/dsl/program.js";
import type { RunEvent } from "../../../src/schema/playwright-run.js";
import { state, visit, observed } from "./draft-cases.js";
import { events } from "./replay-generators.js";
import { eventProcess } from "./event-process/process.js";

const click = { ...visit("click", "Prepare"), start: 10 };
const check = state("Continue", "toBeEnabled");
const file = (events: RunEvent[]) => ({
  ...observed(),
  title: "Ready",
  pageRequests: true,
  events,
});
const question =
  'The check "Continue is enabled" ran beside "click Prepare". Is an await missing?';
const notes = (source: string) =>
  programFromSource(source).scenarios[0].steps.map((step) => step.note);
const baseline = `// Playwright test "Ready" (passed). A box is what the test checks, an arrow is what it does before.
entity Page {
  shows: text
}

look Page shape rounded

page: Page

arrow clickPrepare "click Prepare"

op clickPrepare(target: Page, next: text) {
  effect target.shows := next
}

scenario "Ready" {
  view states page
  show none
  step "Continue is enabled": clickPrepare(page, "Continue is enabled")
  end "Continue is enabled" {
    page.shows == "Continue is enabled"
  }
}
`;

test("only the note and the comment change when a check runs beside a click", () => {
  const sequential = makeDraft(file([click, { ...check, start: 31 }]));
  expect(sequential).toBe(baseline);
  const draft = makeDraft(file([check, click]));
  expect(notes(draft)).toEqual([question]);
  expect(draft).toContain(
    "// 1 check ran beside an action. Is an await missing? The note names it.",
  );
  expect(
    draft.replace(/^\/\/ 1 check.*\n/m, "").replace(/\s+note ".*/, ""),
  ).toBe(baseline);
});

test("uses both name rules and counts both checks even for equal sentences", () => {
  const rules = { names: { "see Continue": "Next", Prepare: "Start" } };
  const draft = makeDraft(file([check, { ...check, start: 1 }, click]), rules);
  expect(draft).toContain(
    "// 2 checks ran beside an action. Is an await missing? The notes name them.",
  );
  expect(notes(draft)).toEqual([
    'The check "Next is enabled" ran beside "click Start". Is an await missing?',
  ]);
});

test("lists three distinct questions after existing details and counts the rest", () => {
  const list = ["A", "B", "C", "D", "E"].map((label) => ({
    ...state(label, "toBeEnabled"),
    duration: 750,
  }));
  const draft = makeDraft(file([...list, click]));
  const questions = ["A", "B", "C"]
    .map((label) => question.replace("Continue", label))
    .join(" ");
  expect(notes(draft)).toEqual([
    "Checks: A is enabled, B is enabled, C is enabled, D is enabled, E is enabled. Took 0.8 s. " +
      questions +
      " and 2 more checks ran beside an action.",
  ]);
  expect(draft.match(/^\/\/ 5 checks ran beside/gm)).toHaveLength(1);
  expect(notes(makeDraft(file([...list.slice(1), click])))[0]).toMatch(
    / and 1 more check ran beside an action\.$/,
  );
});

test("only draft replay adds the question and its report stays the same", () => {
  const recorded = file([check, click]);
  const normal = file([click, { ...check, start: 31 }]);
  const replay = (source: string, run = recorded) =>
    makeReplay(programFromSource(source), run, {}, "process.cmp");
  const model = makeDraft(normal);
  const result = replay(model);
  expect(result.ok).toBe(true);
  expect(result.report).toEqual(replay(model, normal).report);
  const program = loadProgram("run.cmp", (path) =>
    path.endsWith("process.cmp") ? model : result.source!,
  );
  expect(program.scenarios[0].steps[0].note).toBe(question);
  const written = replay(eventProcess(normal));
  expect(written.ok).toBe(true);
  expect(written.source).not.toContain("ran beside");
});

test("a sequential run never gets a question or a comment", () => {
  fc.assert(
    fc.property(events, (list) => {
      let start = 0;
      const sequential = list.map((event) => {
        const current = { ...event, start };
        start += event.duration + 1;
        return current;
      });
      expect(makeDraft(file(sequential))).not.toMatch(
        /ran beside|await missing/,
      );
      // A positive control checks that a disabled detector would fail this property.
      expect(
        makeDraft(
          file([
            ...sequential,
            { ...check, start },
            { ...click, start: start + 2 },
          ]),
        ),
      ).toContain("ran beside");
    }),
    { seed: 678, numRuns: 80 },
  );
});

test("counts one gesture and several gestures", () => {
  const comment = (unrecorded: number) =>
    makeDraft({ ...file([click]), unrecorded });
  expect(comment(1)).toContain("has 1 mouse gesture without a target");
  expect(comment(2)).toContain("has 2 mouse gestures without a target");
});
