import { expect, test } from "vitest";
import type { RunEvent, RunFile } from "../../../src/schema/playwright-run.js";
import { makeReplay } from "../../../src/dsl/cli/replay/replay.js";
import { programFromSource } from "../../../src/dsl/program.js";

const source = `
entity Test {}
entity Page { filled: boolean = false }
entity Api {}
test: Test "Test"
one: Page "/one"
two: Page "/two"
api: Api "POST /reset-password/…"
op open(p: Page) by actor: Test
op fill(p: Page) by actor: Test { effect p.filled := true }
op call(a: Api) by p: Page {
  requires p.filled
  outcome ok {}
  outcome failed {}
}
scenario "Ready" {
  view states one two
  show two.filled
  start { two.filled = true }
  end "Ready" { two.filled }
}
scenario "Empty" {
  end "Empty" { not two.filled }
}
`;
const program = programFromSource(source, "two-pages.cmp");
function open(path: string): RunEvent {
  return {
    action: "open",
    target: { path },
    start: 0,
    duration: 30,
    failed: false,
    steps: [],
  };
}
function request(response: number, start: number): RunEvent {
  return {
    action: "call",
    target: { path: "/reset-password/…", method: "POST", from: "page" },
    response,
    start,
    duration: 20,
    failed: false,
    steps: [],
  };
}
function run(...events: RunEvent[]): RunFile {
  return {
    title: "Open a page",
    version: 1,
    status: "passed",
    events,
    pageRequests: true,
  };
}

test("lists scenario names and inherits the selected view, show, start and ends", () => {
  const observed = run(open("/two"), request(201, 100));
  expect(() => makeReplay(program, observed, {}, "two-pages.cmp")).toThrow(
    'Available scenarios: "Ready", "Empty"',
  );
  expect(() =>
    makeReplay(program, observed, {}, "two-pages.cmp", "Other"),
  ).toThrow('unknown scenario "Other"');
  const replay = makeReplay(program, observed, {}, "two-pages.cmp", "Ready");
  expect(replay.ok).toBe(true);
  expect(replay.source).toContain("view states one two");
  expect(replay.source).toContain("show two.filled");
  expect(replay.source).toContain("two.filled = true");
  expect(replay.source).toContain("call(api) by two outcome ok");
  expect(replay.source).toContain('end "Ready"');
});

test("an exact status beats a class, including refused; other statuses choose their class", () => {
  const observed = run(
    open("/one"),
    request(401, 300),
    open("/two"),
    request(503, 500),
  );
  const replay = makeReplay(
    program,
    observed,
    {
      steps: {
        "Send the request": {
          events: ["POST /reset-password/…"],
          call: "call(api) by one",
          status: {
            "4xx": "outcome failed",
            "401": "refused",
            "5xx": "outcome failed",
          },
        },
      },
    },
    "two-pages.cmp",
    "Ready",
  );
  expect(replay.source).toContain('call(api) by one refused note "HTTP 401"');
  expect(replay.source).toContain(
    'call(api) by one refused actual "outcome failed" note "HTTP 503"',
  );
  expect(replay.ok).toBe(false);
  expect(replay.report[0]).toContain(
    'event 4 "POST /reset-password/…" at 0.5 s (step "Send the request")',
  );
});

test("honors explicit page requests between grouped test actions and moves them after the group", () => {
  const observed = run(
    open("/two"),
    request(201, 40),
    { ...open("/one"), start: 70 },
    request(204, 200),
  );
  const replay = makeReplay(
    program,
    observed,
    {
      steps: {
        "Switch tabs": {
          events: ["open /two", "open /one"],
          call: "open(one) by test",
        },
        "Page traffic": {
          events: ["POST /reset-password/…"],
          call: "call(api) by two",
          status: { "2xx": "outcome ok" },
        },
      },
    },
    "two-pages.cmp",
    "Ready",
  );
  expect(replay.ok).toBe(true);
  expect(replay.source?.match(/step "Page traffic"/g)).toHaveLength(2);
  expect(replay.source?.indexOf('step "Switch tabs"')).toBeLessThan(
    replay.source?.indexOf('step "Page traffic"') ?? 0,
  );
});

test("requires rules to match, rejects overlapping rules, and counts hidden events", () => {
  const observed = run(open("/two"), request(201, 150));
  const replay = (links: Parameters<typeof makeReplay>[2]) =>
    makeReplay(program, observed, links, "two-pages.cmp", "Ready");
  expect(replay({ hide: ["POST /reset-password/…"] }).report[0]).toBe(
    "ok    1 step -> Ready (1 event hidden)",
  );
  expect(() => replay({ hide: ["POST /reset-passwor/…"] })).toThrow(
    'Closest event is "POST /reset-password/…"',
  );
  expect(() =>
    replay({
      steps: {
        first: { events: ["open /two"], call: "open(two) by test" },
        second: { events: ["open /two"], call: "open(two) by test" },
      },
    }),
  ).toThrow('claimed by "first" and "second"');
  expect(() =>
    replay({
      steps: {
        bad: {
          events: ["open /two"],
          call: 'open(two) by test note "unexpected"',
        },
      },
    }),
  ).toThrow("invalid call");
  expect(() =>
    replay({
      steps: {
        missing: { events: ["open /three"], call: "open(two) by test" },
      },
    }),
  ).toThrow('Closest event is "open /two"');
});
