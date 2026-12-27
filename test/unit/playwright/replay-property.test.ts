import * as fc from "fast-check";
import { expect, test } from "vitest";
import { makeDraft } from "../../../src/dsl/cli/draft/process.js";
import { eventKey } from "../../../src/dsl/cli/draft/events.js";
import { makeReplay } from "../../../src/dsl/cli/replay/replay.js";
import { programFromSource } from "../../../src/dsl/program.js";
import type { RunEvent, RunFile } from "../../../src/schema/playwright-run.js";

const actions = fc.array(
  fc.record({
    action: fc.constantFrom("click", "fill", "see", "wait"),
    role: fc.constantFrom("button", "textbox", "element"),
    duration: fc.integer({ min: 0, max: 1000 }),
  }),
  { minLength: 2, maxLength: 8 },
);

function observed(rows: fc.ArbitraryValue<typeof actions>): RunFile {
  const labels = [
    "Réserver",
    "Power",
    "Order 7",
    "名前",
    "Confirm",
    "type",
    "Continue",
    "Save",
  ];
  const events = rows.map(({ role, action, duration }, i): RunEvent => ({
    action,
    target: { role, label: labels[i]! },
    start: i * 1500,
    duration,
    failed: false,
    steps: [],
  }));
  return {
    title: "A recorded run",
    status: "passed",
    version: 1,
    pageRequests: false,
    events,
  };
}

test("round trips random draft events, with explicit links for drafted groups", () => {
  fc.assert(
    fc.property(actions, (rows) => {
      const run = observed(rows);
      const plain = programFromSource(makeDraft(run));
      const replay = makeReplay(plain, run, {}, "draft.cmp");
      expect(replay.ok, replay.report.join("\n")).toBe(true);

      const first = run.events.slice(0, 2);
      for (const event of first) event.steps = ["Prepare controls"];
      const grouped = programFromSource(makeDraft(run));
      const call = grouped.scenarios[0]!.steps[0]!;
      const links = {
        steps: {
          "Prepare controls": {
            events: first.map(eventKey),
            call: `${call.op}(${call.args[0]!.text}) by ${call.by}`,
          },
        },
      };
      const replayGrouped = makeReplay(grouped, run, links, "draft.cmp");
      expect(replayGrouped.ok, replayGrouped.report.join("\n")).toBe(true);
    }),
    { seed: 635, numRuns: 36 },
  );
});

test("a new requires rejects exactly the random event it constrains", () => {
  fc.assert(
    fc.property(actions, fc.nat(), (rows, random) => {
      const run = observed(rows);
      const index = random % rows.length;
      const draft = makeDraft(run);
      const model = programFromSource(draft);
      const step = model.scenarios[0]!.steps[index]!;
      const lines = draft.split("\n");
      const declaration = lines.findIndex((line) =>
        line.startsWith(`op ${step.op}(`),
      );
      lines[declaration] += ` { requires target != ${step.args[0]!.text} }`;
      const altered = programFromSource(lines.join("\n"), "draft.cmp");
      const replay = makeReplay(altered, run, {}, "draft.cmp");
      expect(replay.ok).toBe(false);
      expect(replay.report).toHaveLength(1);
      expect(replay.report[0]).toContain(
        `event ${index + 1} ${JSON.stringify(eventKey(run.events[index]!))}`,
      );
      expect(replay.report[0]).toContain("precondition failed");
    }),
    { seed: 636, numRuns: 40 },
  );
});
