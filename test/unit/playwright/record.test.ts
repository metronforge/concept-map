import * as fc from "fast-check";
import type { TestResult, TestStep } from "@playwright/test/reporter";
import { expect, test } from "vitest";
import { recordedRun } from "../../../src/playwright/recorded-run.js";
import { makeDraft } from "../../../src/dsl/cli/draft/process.js";
import { requestTarget } from "../../../src/playwright/request-target.js";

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
        url: `https://${marker}.example/api/abcdef0123456789?q=${marker}#${marker}`,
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
        path: "/api/…",
        from: "test",
      });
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
