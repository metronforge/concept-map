import * as fc from "fast-check";
import type { TestResult, TestStep } from "@playwright/test/reporter";
import { expect, test } from "vitest";
import { recordedRun } from "../../../src/playwright/recorded-run.js";
import { makeDraft } from "../../../src/dsl/cli/draft/process.js";
import { eventProcess } from "./event-process/process.js";
import { runFile } from "../../../src/schema/playwright-run.js";
import { eventKey } from "../../../src/dsl/cli/draft/events.js";
import { makeReplay } from "../../../src/dsl/cli/replay/replay.js";
import { programFromSource } from "../../../src/dsl/program.js";
import { requestTarget } from "../../../src/playwright/request-target.js";

function privateSegments(marker: string) {
  const plain = marker.replaceAll("-", "");
  return [
    marker,
    "token-" + plain.slice(0, 16) + ".v1",
    "ann+" + plain + "@example.test",
    encodeURIComponent("ann@" + plain + ".test"),
    "%61" + plain,
    "%zz",
  ];
}

function steps(marker: string): TestStep[] {
  const locator = "getByRole('textbox', { name: 'Email' })";
  return [
    {
      title: "Sign in",
      category: "test.step",
      steps: [
        {
          title: `Fill "${marker}"`,
          subtitle: locator,
          params: { value: marker },
          category: "pw:api",
        },
        {
          title: `Expect "${marker}"`,
          params: { locator, expected: marker },
          category: "expect",
          error: { message: marker },
        },
      ],
    },
    {
      title: "POST",
      params: {
        url: `https://${marker}.example/order-history-overview/${privateSegments(marker).join("/")}?q=${marker}#${marker}`,
        method: "POST",
        headers: { authorization: marker },
        data: marker,
      },
      category: "pw:api",
    },
  ] as unknown as TestStep[];
}

function result(marker: string) {
  return {
    status: "failed",
    startTime: new Date(0),
    steps: steps(marker),
    annotations: [],
    attachments: [{ name: marker, body: Buffer.from(marker) }],
  } as unknown as TestResult;
}

test("keeps only approved fields and never forwards run values", () => {
  fc.assert(
    fc.property(fc.uuid(), (marker) => {
      const run = recordedRun("Sign-in test", result(marker));
      const draft = makeDraft(run);
      expect(JSON.stringify(run)).not.toContain(marker);
      expect(draft).not.toContain(marker);
      expect(run.events.map(({ action }) => action)).toEqual([
        "fill",
        "see",
        "call",
      ]);
      expect(run.events[0]).toMatchObject({
        target: { role: "textbox", label: "Email" },
        steps: ["Sign in"],
      });
      expect(run.events[2]?.target).toEqual({
        method: "POST",
        path:
          "/order-history-overview/" +
          privateSegments(marker)
            .map(() => "…")
            .join("/"),
        from: "test",
      });
      for (const secret of privateSegments(marker)) {
        expect(JSON.stringify(run)).not.toContain(secret);
        expect(draft).not.toContain(secret);
      }
      expect(draft).toContain("Sign in");
    }),
    { seed: 553, numRuns: 24 },
  );
});

test("takes only the HTTP path and masks encoded identifiers", () => {
  expect(
    requestTarget(
      "GET",
      "https://host/path/%616263646566/abcdefghijklmnop?x=secret#x",
      "page",
    ),
  ).toEqual({ method: "GET", path: "/path/%616263646566/…", from: "page" });
  expect(
    requestTarget("POST", "https://host/api/%61bcdefghijklmnop", "test")?.path,
  ).toBe("/api/…");
  expect(
    requestTarget("GET", "data:text/plain,secret", "page"),
  ).toBeUndefined();
});

test("rejects unredacted segments when reading either a page path or a request", () => {
  const run = recordedRun("A test", result("abcdefghijklmnopqrstuvwxyz"));
  for (const segment of privateSegments(
    "01234567-89ab-4cde-a123-456789abcdef",
  )) {
    for (const action of ["open", "call"]) {
      const target = action === "open" ? {} : { method: "GET", from: "test" };
      const event = {
        action,
        target: { ...target, path: "/reset-password/" + segment },
        start: 0,
        duration: 10,
        failed: false,
        steps: [],
      };
      expect(runFile.safeParse({ ...run, events: [event] }).success).toBe(
        false,
      );
    }
  }
});

test("redacts the reset-token shape and preserves the ordinary route", () => {
  const url =
    "https://example.test/reset-password/eyJhbGciOi-J9.abc_DEF-123/ann@example.com/order-history-overview";
  expect(requestTarget("POST", url, "test")?.path).toBe(
    "/reset-password/…/…/order-history-overview",
  );
});

test("replays captured values with and without links without forwarding private markers", () => {
  fc.assert(
    fc.property(fc.uuid(), (marker) => {
      const run = recordedRun("Sign-in test", result(marker));
      run.status = "passed";
      run.events = run.events.map((event) => ({
        ...event,
        steps: [],
        failed: false,
      }));
      const draft = programFromSource(makeDraft(run), "draft.cmp");
      const program = programFromSource(eventProcess(run), "written.cmp");
      const fill = program.scenarios[0]!.steps[0]!;
      const links = {
        steps: {
          "Fill the form": {
            events: [eventKey(run.events[0]!)],
            call: `${fill.op}(${fill.args[0]!.text}) by ${fill.by}`,
          },
        },
      };
      for (const [process, rules] of [
        [draft, {}],
        [program, {}],
        [program, links],
      ] as const) {
        const replay = makeReplay(process, run, rules, "process.cmp");
        expect(replay.ok, replay.report.join("\n")).toBe(true);
        const printed = JSON.stringify(replay);
        for (const secret of [marker, ...privateSegments(marker)])
          expect(printed).not.toContain(secret);
      }
    }),
    { seed: 635, numRuns: 24 },
  );
});
