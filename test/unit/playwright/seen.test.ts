import type { TestResult } from "@playwright/test/reporter";
import { expect, test } from "vitest";
import { recordedRun } from "../../../src/playwright/recorded-run.js";
import { makeDraft } from "../../../src/dsl/cli/draft/process.js";
import { makeReplay } from "../../../src/dsl/cli/replay/replay.js";
import { programFromSource } from "../../../src/dsl/program.js";

const timeout = "Timeout:  400ms";
const missing = "Error: element(s) not found";
const header = "expect(locator).toHaveText(expected) failed\n";
const author = 'expect(custom)\nReceived: "x"\nTimeout: 1ms\n';
function record(message: string, kind = "toHaveText", expectedText = true) {
  const result = {
    status: "failed",
    startTime: new Date(0),
    annotations: [],
    steps: [
      {
        category: "expect",
        title: 'Expect "' + kind + '"',
        duration: 3000,
        params: { locator: "getByLabel('Role')", expected: "secret-expected" },
        error: { message },
      },
    ],
  } as unknown as TestResult;
  return recordedRun("Check", result, { expectedText });
}

function read(body: string, kind?: string) {
  const event = record(
    author + header + body + "\nCall log:\nReceived: 5\n" + timeout,
    kind,
  ).events[0]!;
  if (event.action === "see") return event.check;
}

test("only the last assertion before its call log supplies evidence", () => {
  expect(read(timeout + "\n" + missing)?.seen).toBe("missing");
  for (const body of [
    missing,
    "Received: visible",
    timeout,
    "Page closed",
    "Error: strict mode violation",
    "Error: bad selector",
    "Error: Element is not an <input> element",
  ])
    expect(read(body)?.seen).toBeUndefined();
  for (const kind of ["poll toHaveText", "toPass", "toBe"])
    expect(read("Received: 3\n" + timeout, kind)?.seen).toBeUndefined();
});

test("reads a coloured negated assertion and omits two-state text", () => {
  const failed = record(
    'Error: \u001b[2mexpect(locator).not.toBeHidden() failed\u001b[22m\nReceived: \u001b[31m"hidden"\u001b[0m\n' +
      timeout,
    "not toBeHidden",
  );
  expect(failed.events[0]).toMatchObject({
    check: { not: true, seen: "opposite" },
  });
  expect(failed.events[0]).not.toHaveProperty("check.seenText");
});

test("reads only certain single-line values", () => {
  const text = 'Go "home" \\ here';
  for (const value of [text, "a".repeat(80)]) {
    expect(
      read("Received string: " + JSON.stringify(value) + "\n" + timeout),
    ).toMatchObject({ seen: "opposite", seenText: value });
  }
  expect(read("Received:  0\n" + timeout, "toHaveCount")?.seenText).toBe("0");
  expect(
    read(
      'Received: "https://example.test/path?secret-key"\n' + timeout,
      "toHaveURL",
    )?.seenText,
  ).toBe("/path");
  for (const body of [
    "- Expected  - 1\n+ Received  + 2",
    "- Expected substring  - 1\n+ Received string     + 2",
    'Received: ["a"]',
    'Received: "unfinished',
    'Received: ""',
    'Received: "one\\ntwo"',
    "Received: " + JSON.stringify("a".repeat(81)),
  ]) {
    const check = read(timeout + "\n" + body);
    expect(check?.seen).toBe("opposite");
    expect(check).not.toHaveProperty("seenText");
  }
});

test("keeps page, expected and URL secrets out of all three files by default", () => {
  for (const [kind, received] of [
    ["toHaveText", "secret-page"],
    ["toHaveURL", "https://site.test/page?secret-query"],
  ]) {
    const run = record(
      header + "Received: " + JSON.stringify(received) + "\n" + timeout,
      kind,
      false,
    );
    const draft = makeDraft(run);
    const replay = makeReplay(programFromSource(draft), run, {}, "draft.cmp");
    expect(replay.ok).toBe(true);
    for (const file of [JSON.stringify(run), draft, replay.source!])
      expect(file).not.toContain("secret-");
    expect(run.events[0]).toMatchObject({ check: { seen: "opposite" } });
    expect(run.events[0]).not.toHaveProperty("check.text");
    expect(run.events[0]).not.toHaveProperty("check.seenText");
  }
});
