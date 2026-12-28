import { expect, test } from "vitest";
import { programFromSource } from "../../../src/dsl/program.js";
import { makeReplay } from "../../../src/dsl/cli/replay/replay.js";
import type { RunEvent, RunFile } from "../../../src/schema/playwright-run.js";

const processSource = `
entity Test {}
entity Button { clicked: boolean = false }
entity Element { ready: boolean = false }
test: Test "Test"
continue: Button "Continue"
help: Element "Help"
op click(target: Button) by actor: Test { effect target.clicked := true }
op clickElement(target: Element) by actor: Test {
  requires continue.clicked
  effect target.ready := true
}
scenario "Help" {
  step "Prepare": click(continue) by test
  step "Show help": clickElement(help) by test
  end "Ready" { help.ready }
}
`;
const process = programFromSource(processSource, "written.cmp");

function click(label: string, start: number, failed = false): RunEvent {
  return {
    action: "click",
    target: { label, role: "button" },
    start,
    duration: 40,
    failed,
    steps: [],
  };
}

function file(
  events: RunEvent[],
  status: RunFile["status"] = "passed",
): RunFile {
  return {
    version: 1,
    title: "Open help",
    pageRequests: false,
    status,
    events,
  };
}

test("links a draft-style operation when the typed match is unique", () => {
  const replay = makeReplay(
    process,
    file([click("Continue", 0), click("Help", 700)]),
    {},
    "written.cmp",
  );
  expect(replay.ok).toBe(true);
  expect(replay.report).toEqual(["ok    2 steps -> Ready (0 events hidden)"]);
  expect(replay.source).toContain('use "written.cmp"');
  expect(replay.source).toContain('scenario "Run: Open help"');
  expect(replay.source).toContain("clickElement(help) by test");
});

test("reports the event and authored declaration when execution rejects a link", () => {
  const replay = makeReplay(
    process,
    file([click("Help", 700)]),
    {},
    "written.cmp",
  );
  expect(replay.ok).toBe(false);
  expect(replay.report.join("\n")).toMatch(
    /event 1 "click Help" at 0\.7 s \(automatic link\).*precondition failed: continue\.clicked.*written\.cmp:/,
  );
  expect(replay.source).toContain("clickElement(help)");
});

test("stops at a failed event and leaves later events out", () => {
  const replay = makeReplay(
    process,
    file([click("Continue", 0, true), click("Unused", 500)], "failed"),
    {},
    "written.cmp",
  );
  expect(replay.ok).toBe(true);
  expect(replay.source).toContain('actual "Action did not finish after 0.0 s"');
  expect(replay.source).toContain('end "Stopped at Click Continue"');
  expect(replay.source).not.toContain("Unused");
  expect(replay.report.join("\n")).toMatch(
    /test failed.*process allowed everything before/i,
  );
});

test("a passed run must reach an authored end", () => {
  const replay = makeReplay(
    process,
    file([click("Continue", 0)]),
    {},
    "written.cmp",
  );
  expect(replay.ok).toBe(false);
  expect(replay.report.join("\n")).toContain(
    "the test finished, but the process did not",
  );
});

test("explicit links repeat and name their step", () => {
  const events = [
    click("Open panel", 0),
    click("Focus panel", 50),
    click("Open panel", 100),
    click("Focus panel", 160),
    click("Help", 300),
  ];
  const replay = makeReplay(
    process,
    file(events),
    {
      steps: {
        "Open the panel": {
          events: ["click Open panel", "click Focus panel"],
          call: "click(continue) by test",
        },
      },
    },
    "written.cmp",
  );
  expect(replay.ok).toBe(true);
  expect(replay.source?.match(/step "Open the panel"/g)).toHaveLength(2);
});

test("lists unlinked events and reports ambiguous typed operation names", () => {
  const ambiguous = programFromSource(
    processSource + "\nop clickElement2(target: Element) by actor: Test",
  );
  const replay = makeReplay(
    ambiguous,
    file([click("Help", 100), click("Unknown", 400)]),
    {},
    "written.cmp",
  );
  expect(replay.ok).toBe(false);
  expect(replay.report.join("\n")).toMatch(/event 1 "click Help".*ambiguous/);
  expect(replay.report.join("\n")).toMatch(/event 2 "click Unknown"/);
});

test("reports at most twenty unlinked events, once each", () => {
  const replay = makeReplay(
    process,
    file(Array.from({ length: 23 }, (_, i) => click(`Unknown ${i}`, i * 100))),
    {},
    "written.cmp",
  );
  expect(replay.report).toHaveLength(21);
  expect(replay.report.at(-1)).toBe("and 3 more unlinked events");
  expect(replay.report[0]).toMatch(
    /event 1 "click Unknown 0" at 0\.0 s.*Closest name/,
  );
  expect(replay.report[19]).toContain('event 20 "click Unknown 19"');
});

test("rejects skipped, interrupted and empty runs and checks unobserved failures", () => {
  for (const status of ["skipped", "interrupted"] as const)
    expect(() =>
      makeReplay(process, file([click("Help", 0)], status), {}, "written.cmp"),
    ).toThrow(`cannot replay a ${status} test`);
  expect(() => makeReplay(process, file([]), {}, "written.cmp")).toThrow(
    "no events",
  );
  const failed = file([click("Help", 0)], "failed");
  const broken = makeReplay(process, failed, {}, "written.cmp");
  expect(broken.ok).toBe(false);
  expect(broken.report[0]).toContain("precondition failed");
});

test("replays a waiting assertion after actions that finish before it", () => {
  const model = programFromSource(
    processSource +
      `
op see(target: Element) by actor: Test { requires continue.clicked }
  `,
  );
  const observation: RunEvent = {
    ...click("Help", 0),
    action: "see",
    duration: 1000,
  };
  const replay = makeReplay(
    model,
    file([observation, click("Continue", 300), click("Help", 1200)]),
    {},
    "written.cmp",
  );
  expect(replay.ok, replay.report.join("\n")).toBe(true);
  expect(replay.source?.indexOf('step "Click Continue"')).toBeLessThan(
    replay.source?.indexOf('step "See Help"') ?? 0,
  );
});
