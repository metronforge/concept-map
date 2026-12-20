import { expect, test } from "vitest";
import { drawingChecks } from "../../../scripts/sketches/baseline.mjs";

const checks = [...drawingChecks()];

test("all 23 book maps run at both widths with both engines", () => {
  expect(new Set(checks.map(({ name }) => name)).size).toBe(92);
});

test.each(checks)("$name", async ({ run }) => {
  const failures = await run();
  expect(failures, failures.join("\n")).toEqual([]);
});
