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

const requests = fc.array(
  fc.record({
    response: fc.integer({ min: 200, max: 599 }),
    from: fc.constantFrom("test" as const, "page" as const),
  }),
  { minLength: 4, maxLength: 12 },
);

function withRequests(
  run: RunFile,
  rows: fc.ArbitraryValue<typeof requests>,
  title: string,
): RunFile {
  const first = run.events.slice(0, 2);
  const navigate: RunEvent = {
    ...first[0]!,
    action: "open",
    target: { path: "/orders" },
  };
  for (const event of first) event.steps = [title];
  const network = rows.map(({ response, from }, i): RunEvent => ({
    ...first[0]!,
    action: "call",
    target: { method: "GET", path: "/orders/data", from },
    response,
    start: i ? 1500 + 100 + i * 35 : 120,
    steps: from === "test" && i === 1 ? [title] : [],
  }));
  network[0] = {
    ...network[0]!,
    target: { method: "GET", path: "/orders/data", from: "page" },
    response: 503,
  } as RunEvent;
  network[1] = {
    ...network[1]!,
    target: { method: "GET", path: "/orders/data", from: "test" },
    response: 204,
    steps: [title],
  } as RunEvent;
  return {
    ...run,
    pageRequests: true,
    events: [navigate, ...run.events, ...network].map((event, i) =>
      i ? { ...event, start: event.start + 1 } : event,
    ),
  };
}

test("round trips random drafts with grouped actions and requests from both actors without rules", () => {
  fc.assert(
    fc.property(
      actions,
      requests,
      fc.constantFrom("Prepare controls", "if", "5 actions", "準備"),
      (rows, calls, title) => {
        const plain = observed(rows);
        const observedRun = withRequests(plain, calls, title);
        const draft = programFromSource(makeDraft(observedRun));
        const replay = makeReplay(draft, observedRun, {}, "draft.cmp");
        expect(replay.ok, replay.report.join("\n")).toBe(true);
        expect(replay.report[0]).toContain("0 events hidden");
      },
    ),
    { seed: 635, numRuns: 72 },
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
