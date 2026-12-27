import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type {
  FullConfig,
  FullResult,
  Reporter as ReporterHook,
  TestCase,
  TestResult,
} from "@playwright/test/reporter";
import { expect, test, vi } from "vitest";
import Reporter from "../../../src/playwright/index.js";
import { runFile } from "../../../src/schema/playwright-run.js";
import { requestAnnotation } from "../../../src/playwright/transport.js";
import { recordedRun } from "../../../src/playwright/recorded-run.js";

function attempt(overrides: Partial<TestResult> = {}): TestResult {
  return {
    status: "passed",
    startTime: new Date(0),
    annotations: [],
    steps: [],
    retry: 0,
    ...overrides,
  } as TestResult;
}

const passed: FullResult = {
  status: "passed",
  startTime: new Date(0),
  duration: 0,
};

test("reports the minimum version without creating a run file", async () => {
  const diagnostic = vi.spyOn(console, "warn").mockImplementation(() => {});
  try {
    const reporter = new Reporter();
    reporter.onBegin({ version: "1.62.1" } as FullConfig);
    expect(await (reporter as ReporterHook).onEnd?.(passed)).toBeUndefined();
    expect(diagnostic).toHaveBeenCalledTimes(1);
    expect(diagnostic).toHaveBeenCalledWith(
      expect.stringContaining("1.63.0 or later"),
    );
  } finally {
    diagnostic.mockRestore();
  }
});

test("writes one distinct run file for each attempt, even with colliding names", () => {
  const folder = mkdtempSync(join(tmpdir(), "concept-map-reporter-"));
  try {
    const reporter = new Reporter({ outputDir: folder });
    reporter.onBegin({ version: "1.63.0" } as FullConfig);
    const aTest = {
      title: "A test",
      parent: { project: () => ({ name: "Chrome" }) },
    } as unknown as TestCase;
    reporter.onTestEnd(aTest, attempt({ status: "failed" }));
    reporter.onTestEnd(aTest, attempt({ retry: 1 }));
    reporter.onTestEnd(aTest, attempt());
    const files = readdirSync(folder).sort();
    expect(files).toEqual([
      "chrome-a-test-attempt-1-2.json",
      "chrome-a-test-attempt-1.json",
      "chrome-a-test-attempt-2.json",
    ]);
    const runs = files.map((path) =>
      runFile.parse(JSON.parse(readFileSync(join(folder, path), "utf8"))),
    );
    expect(runs.map(({ status }) => status)).toEqual([
      "passed",
      "failed",
      "passed",
    ]);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

test("accepts only checked request samples and keeps their response metadata", () => {
  const sample = {
    target: { method: "GET", path: "/orders", from: "page" },
    started: 25,
    duration: 5,
    failed: false,
    response: 503,
  };
  const result = recordedRun(
    "Requests",
    attempt({
      annotations: [
        {
          type: requestAnnotation,
          description: JSON.stringify([
            sample,
            { ...sample, headers: { token: "secret" } },
            {
              ...sample,
              target: { ...sample.target, path: "/orders?token=secret" },
            },
          ]),
        },
      ],
    }),
  );
  expect(result.pageRequests).toBe(true);
  expect(result.events).toEqual([
    {
      action: "call",
      target: sample.target,
      start: 25,
      duration: 5,
      failed: false,
      response: 503,
      steps: [],
    },
  ]);
});

test("a write failure warns once and leaves the result alone", async () => {
  const folder = mkdtempSync(join(tmpdir(), "concept-map-report-write-"));
  const outputDir = join(folder, "runs");
  const diagnostic = vi.spyOn(console, "warn").mockImplementation(() => {});
  try {
    const reporter = new Reporter({ outputDir });
    reporter.onBegin({ version: "1.64.1" } as FullConfig);
    rmSync(outputDir, { recursive: true });
    writeFileSync(outputDir, "");
    const fake = {
      title: "Writing failed",
      parent: { project: () => undefined },
    } as unknown as TestCase;
    reporter.onTestEnd(fake, attempt());
    reporter.onTestEnd(fake, attempt());
    expect(await (reporter as ReporterHook).onEnd?.(passed)).toBeUndefined();
    expect(diagnostic).toHaveBeenCalledTimes(1);
    expect(diagnostic).toHaveBeenCalledWith(
      expect.stringContaining("could not write"),
    );
  } finally {
    diagnostic.mockRestore();
    rmSync(folder, { recursive: true, force: true });
  }
});
