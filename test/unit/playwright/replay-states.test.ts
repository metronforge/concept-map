import { events } from "./replay-generators.js";
import * as fc from "fast-check";
import { expect, test } from "vitest";
import { makeDraft } from "../../../src/dsl/cli/draft/process.js";
import { makeReplay } from "../../../src/dsl/cli/replay/replay.js";
import { programFromSource } from "../../../src/dsl/program.js";
import type { ReplayLinks } from "../../../src/schema/playwright-links.js";
import type { RunEvent, RunFile } from "../../../src/schema/playwright-run.js";
import { runFile } from "../../../src/schema/playwright-run.js";
import { inOrder, observed, state, visit } from "./draft-cases.js";

const run = (
  events: RunEvent[],
  status: RunFile["status"] = "passed",
): RunFile => ({ ...observed(), status, events: inOrder(events) });

function replay(
  draft: RunFile | string,
  later: RunFile,
  rules: ReplayLinks = {},
) {
  const source = typeof draft === "string" ? draft : makeDraft(draft);
  const program = programFromSource(source, "draft.cmp");
  return makeReplay(program, later, rules, "draft.cmp");
}

const disabled = state("Save", "toBeDisabled");
const enabled = state("Save", "toBeEnabled");
const fill = visit("fill", "Title");
const clear = visit("clear", "Title");
const open = visit("open", "/");
const form = [open, disabled, fill, enabled];

const checks = fc.array(
  fc.constantFrom(
    state("Save", "toHaveCSS", { property: "color" }),
    state("Save", "toHaveAttribute", { property: "title" }),
    state("Role", "toHaveText"),
    state("Role", "toHaveText", { value: 1 }),
    state("Role", "toHaveText", { value: 2 }),
  ),
  { minLength: 1, maxLength: 12 },
);

function overlappingRuns() {
  fc.assert(
    fc.property(events, fc.integer({ min: 2, max: 1000 }), (list, overlap) => {
      const recorded = run([
        ...list,
        { ...enabled, duration: 100 + overlap },
        clear,
      ]);
      const result = replay(recorded, recorded);
      expect(result.ok, result.report.join("\n")).toBe(true);
      expect(result.source).toContain("ran beside");
    }),
    { seed: 678, numRuns: 60 },
  );
}

test("a run passes on its own draft, whatever it contains", () => {
  overlappingRuns();
  fc.assert(
    fc.property(checks, (list) => {
      const file = runFile.parse(run(list.flatMap((check) => [clear, check])));
      const result = replay(file, file);
      expect(result.ok, result.report.join("\n")).toBe(true);
    }),
    { seed: 677, numRuns: 80 },
  );
  fc.assert(
    fc.property(events, fc.nat(), (list, at) => {
      const passed = replay(run(list), run(list));
      expect(passed.ok, passed.report.join("\n")).toBe(true);
      const stopped = list.map((event, i) =>
        i === at % list.length ? { ...event, failed: true } : event,
      );
      const last = stopped[at % list.length]!;
      if (last.action === "see" && last.check) {
        last.check = {
          ...last.check,
          seen: at % 3 ? "opposite" : "missing",
          ...(at % 3 === 1 &&
            last.check.is === "toHaveText" && { seenText: "observed" }),
        };
      }
      const failed = run(stopped, "failed");
      const own = replay(
        run(stopped.slice(0, (at % list.length) + 1), "failed"),
        failed,
      );
      expect(own.ok, own.report.join("\n")).toBe(true);
      if (last.action === "see" && last.check?.seen)
        expect(own.source).toContain("Waited ");
    }),
    { seed: 661, numRuns: 120 },
  );
});

test("names the first step that the process does not have", () => {
  const draft = run(form);
  expect(replay(draft, run([open, disabled, clear, enabled])).report).toEqual([
    'FAIL  event 3 "clear Title" at 0.2 s: the process has no arrow "clear Title". Closest is "fill Title".',
  ]);
  expect(
    replay(draft, run([open, disabled, fill, state("Save", "toBeHidden")]))
      .report[0],
  ).toContain('the process has no state "Save is hidden".');
  expect(replay(draft, run([open, enabled])).report[0]).toContain(
    'in the process "open /" does not lead from the start to "Save is enabled".',
  );
});

test("a run that stops half way still follows the process", () => {
  const { ok, report, source } = replay(
    run([open, visit("click", "Create"), disabled, enabled]),
    run([{ ...open, failed: true }], "failed"),
  );
  expect(ok).toBe(true);
  expect(report).toEqual([
    "ok    1 step -> Stopped at Save is disabled +1 (0 events hidden)",
    'Test failed at event 1 "open /" at 0.0 s. The process allowed everything before it.',
  ]);
  expect(source).toContain('actual "Action did not finish after 0.0 s"');
});

test("an added condition rejects the run at its step", () => {
  const source = makeDraft(run(form)).replace(
    "op fillTitle(target: Page, next: text) {",
    'op fillTitle(target: Page, next: text) {\n  requires target.shows == "Other"',
  );
  const { ok, report } = replay(source, run(form));
  expect(ok).toBe(false);
  expect(report[0]).toContain('event 3 "fill Title"');
  expect(report[0]).toContain("precondition failed");
});

test("takes the rules of the draft, and no links by event", () => {
  const rules = { names: { Save: "The button" }, hide: ["open /"] };
  const draft = makeDraft(run(form), rules);
  expect(replay(draft, run(form), rules).report).toEqual([
    "ok    2 steps -> The button is enabled (1 event hidden)",
  ]);
  const steps = { Open: { events: ["open /"], call: "open(page)" } };
  expect(() => replay(draft, run(form), { steps })).toThrow(/remove `steps`/);
  const other = 'scenario "Other" { end "Done" { true } }';
  expect(() => replay(other, run(form), rules)).toThrow(/`names` and `groups`/);
});
