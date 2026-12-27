import * as fc from "fast-check";
import { expect, test } from "vitest";
import { makeDraft } from "../../../src/dsl/cli/draft/process.js";
import { eventKey } from "../../../src/dsl/cli/draft/events.js";
import { allOrders } from "../../../src/dsl/cli/all-orders.js";
import { programFromSource } from "../../../src/dsl/program.js";
import { parse, print, runAll, toSourceMap } from "../../../src/dsl/index.js";
import { check, layout } from "../../../src/layout/index.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import type { RunEvent, RunFile } from "../../../src/schema/playwright-run.js";
import type { DraftRules } from "../../../src/schema/playwright-rules.js";

const label = fc.constantFrom(
  "Email",
  "end",
  "5 things",
  "名札",
  'A "quote"',
  "Sign in",
  "Café",
  "a\\b",
);
const entries = fc.array(
  fc.record({
    action: fc.constantFrom("fill", "click", "see", "wait"),
    duration: fc.integer({ min: 0, max: 1000 }),
    failed: fc.boolean(),
    label,
    role: fc.constantFrom("textbox", "button", "element"),
  }),
  { minLength: 2, maxLength: 7 },
);

function recorded(input: fc.ArbitraryValue<typeof entries>): RunFile {
  const events: RunEvent[] = input.map(
    ({ action, label, role, ...timing }, index) => ({
      ...timing,
      action,
      start: index * 1500,
      target: { role, label },
      steps: [],
    }),
  );
  events.splice(1, 0, {
    action: "call",
    target: { method: "GET", path: "/api/orders", from: "page" },
    start: 1200,
    response: 200,
    failed: false,
    duration: 40,
    steps: [],
  });
  return {
    version: 1,
    title: "An observed test",
    status: "passed",
    pageRequests: true,
    events,
  };
}

function rulesFor(run: RunFile): DraftRules {
  return {
    names: { "GET /api/orders": "Orders API" },
    groups: {
      Prepare: {
        box: "Form",
        events: [eventKey(run.events[0]!), eventKey(run.events[2]!)],
      },
    },
  };
}

async function checkDraft(draft: string) {
  expect(print(parse(draft))).toBe(draft);
  const program = programFromSource(draft);
  const traces = runAll(program);
  expect(traces[0]?.end).toBeDefined();
  const audit = allOrders(program, program.scenarios[0]!);
  expect(audit.failure).toBeUndefined();
  expect([...audit.ends].every((end) => end.label)).toBe(true);
  const map = toSourceMap(program, traces);
  const report = check(map, await layout(map, dagreEngine));
  expect(report.hard).toBe(0);
}

test("random event lists produce checked, drawable drafts with and without rules", async () => {
  await fc.assert(
    fc.asyncProperty(entries, async (input) => {
      const run = recorded(input);
      await checkDraft(makeDraft(run));
      await checkDraft(makeDraft(run, rulesFor(run)));
    }),
    { seed: 553, numRuns: 24 },
  );
});
