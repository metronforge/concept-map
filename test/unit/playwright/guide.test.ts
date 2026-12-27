import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

test("the Playwright guide configures the installed package by name", () => {
  const guide = readFileSync("docs/PLAYWRIGHT.md", "utf8");
  expect(guide).toMatch(/\["@metronforge\/concept-map\/playwright"\]/);
});
