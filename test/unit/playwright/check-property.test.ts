import type { TestStep } from "@playwright/test/reporter";
import { expect, test } from "vitest";
import { recordedSteps } from "../../../src/playwright/steps.js";
import { runFile } from "../../../src/schema/playwright-run.js";
import { observed } from "./draft-cases.js";

function record(
  kind: string,
  expected: unknown,
  expectedText: boolean,
  failed = false,
) {
  const step = {
    category: "expect",
    title: 'Expect "' + kind + '"',
    params: { locator: "getByLabel('Save')", expected },
    ...(failed && {
      error: {
        message:
          "expect(locator)." +
          kind +
          '() failed\nReceived: "red"\nTimeout: 400ms',
      },
    }),
  } as unknown as TestStep;
  const { events } = recordedSteps([step], 0, { expectedText });
  const event = runFile.parse({ ...observed(), events }).events[0]!;
  if (event.action === "see") return event.check;
}

test.each(["toHaveCSS", "toHaveAttribute"])(
  "%s records the property even when the value is absent",
  (is) => {
    for (const asked of [false, true]) {
      for (const property of ["title", "_a:b.c-2", "x".repeat(60)]) {
        expect(record(is, property, asked)).toEqual({ is, property });
        expect(record("not " + is, property, asked)).toEqual({
          is,
          not: true,
          property,
        });
      }
      for (const invalid of [
        "",
        "x".repeat(61),
        "a b",
        "?key",
        3,
        undefined,
        {},
        { indeterminate: true },
      ])
        expect(record(is, invalid, asked)).toEqual({ is });
    }
    expect(record(is, "color", true, true)).toEqual({
      is,
      property: "color",
      seen: "opposite",
      seenText: "red",
    });
    expect(record(is, "color", false, true)).toEqual({
      is,
      property: "color",
      seen: "opposite",
    });
  },
);
