import { expect, test } from "vitest";
import type { ReplayLinks } from "../../../src/schema/playwright-links.js";
import type { RunEvent, RunFile } from "../../../src/schema/playwright-run.js";
import { eventProcess } from "./event-process/process.js";
import { makeReplay } from "../../../src/dsl/cli/replay/replay.js";
import { programFromSource } from "../../../src/dsl/program.js";

const base = { duration: 50, failed: false, steps: [] };
const open: RunEvent = {
  ...base,
  action: "open",
  target: { path: "/" },
  start: 0,
};
const see: RunEvent = {
  ...base,
  action: "see",
  target: { role: "element", label: "Ready" },
  start: 400,
};

function run(
  events: RunEvent[],
  status: RunFile["status"] = "passed",
): RunFile {
  return { title: "Ready", status, version: 1, pageRequests: true, events };
}

function request(from: "page" | "test", start: number): RunEvent {
  return {
    ...base,
    action: "call",
    target: { from, method: "GET", path: "/reset" },
    start,
    response: 200,
  };
}

const links: ReplayLinks = {
  hide: ["GET /health"],
  steps: {
    "Later work": { events: ["see Ready"], call: "see(ready) by test" },
  },
};
const process = programFromSource(eventProcess(run([open, see])));

test.each(["failed", "timedOut"] as const)(
  "counts unused rules on a %s run",
  (status) => {
    const observed = run([{ ...open, failed: true }, see], status);
    const replay = makeReplay(process, observed, links, "written.cmp");
    expect(replay.ok, replay.report.join("\n")).toBe(true);
    expect(
      replay.report.filter((line) => /2 unused rules/.test(line)),
    ).toHaveLength(1);
    expect(replay.source).not.toContain('step "Later work"');
  },
);

test("passed runs still reject unused hide and step rules", () => {
  expect(() => makeReplay(process, run([open]), links, "written.cmp")).toThrow(
    /Hide rule.*no event/,
  );
  expect(() =>
    makeReplay(process, run([open]), { steps: links.steps }, "written.cmp"),
  ).toThrow(/Link rule.*no event/);
});

test.each(["see(", "nonexistent(ready) by test"])(
  "rejects an unused invalid call %s",
  (call) => {
    const rules = { steps: { Bad: { events: ["see Ready"], call } } };
    const observed = run([{ ...open, failed: true }], "failed");
    expect(() => makeReplay(process, observed, rules, "written.cmp")).toThrow(
      /invalid call/,
    );
  },
);

test("chooses separate performers for the same request from the test and page", () => {
  const recorded = run([open, request("test", 150), request("page", 300)]);
  const draft = programFromSource(eventProcess(recorded));
  const replay = makeReplay(draft, recorded, {}, "draft.cmp");
  expect(replay.ok, replay.report.join("\n")).toBe(true);
  expect(replay.source).toMatch(/call\(.*\) by test outcome ok/);
  const page = draft.instances.find(({ label }) => label === "/")!;
  expect(replay.source).toContain(`by ${page.name} outcome ok`);
});

test("never substitutes the page for a test or the test for a page", () => {
  for (const from of ["page", "test"] as const) {
    const opposite = from === "page" ? "test" : "page";
    const draft = programFromSource(
      eventProcess(run([open, request(opposite, 150)])),
    );
    const replay = makeReplay(
      draft,
      run([open, request(from, 150)]),
      {},
      "draft.cmp",
    );
    expect(replay.ok).toBe(false);
    expect(replay.report[0]).toContain("no link");
  }
});

test("automatically links a draft group and then its intervening page request", () => {
  const group = { steps: ["Get ready"], group: 0 };
  const observed = run([
    { ...open, ...group },
    request("page", 120),
    { ...see, ...group },
  ]);
  const draft = programFromSource(eventProcess(observed));
  const replay = makeReplay(draft, observed, {}, "draft.cmp");
  expect(replay.ok, replay.report.join("\n")).toBe(true);
  expect(replay.source).toMatch(/step "Get ready": getReady\(.*\) by test/);
  expect(replay.source?.indexOf('step "Get ready"')).toBeLessThan(
    replay.source?.indexOf('step "GET /reset"') ?? 0,
  );
  expect(replay.report[0]).toContain("2 steps");
});

test("an explicit step takes precedence over the recorded group", () => {
  const group = { steps: ["Get ready"], group: 0 };
  const observed = run([
    { ...open, ...group },
    { ...see, ...group },
  ]);
  const draft = programFromSource(eventProcess(observed));
  const op = draft.ops[0]!;
  const target = draft.instances.find(({ label }) => label === "Get ready")!;
  const rules = {
    steps: {
      Named: {
        events: ["open /", "see Ready"],
        call: `${op.name}(${target.name}) by test`,
      },
    },
  };
  const replay = makeReplay(draft, observed, rules, "draft.cmp");
  expect(replay.ok).toBe(true);
  expect(replay.source).toContain('step "Named"');
  expect(replay.source).not.toContain('step "Get ready"');
});

test("does not repeat the location already in an interpreter message", () => {
  const model = programFromSource(
    `entity Test {}
entity Page { allowed: boolean = true }
test: Test "Test"
page: Page "/"
op open(p: Page) by t: Test { effect p.allowed := false }
rule allowed = page.allowed
scenario "Open" { end "Done" { true } }
`,
    "orders.cmp",
  );
  const replay = makeReplay(model, run([open]), {}, "orders.cmp");
  expect(replay.report[0]?.match(/orders\.cmp:/g)).toHaveLength(1);
  expect(replay.report[0]).toContain("declared at orders.cmp:6:1");
});
