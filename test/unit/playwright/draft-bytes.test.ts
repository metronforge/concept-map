import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { makeDraft } from "../../../src/dsl/cli/draft/process.js";
import { draftRules } from "../../../src/schema/playwright-rules.js";
import { runFile } from "../../../src/schema/playwright-run.js";

function fixture(name: string): unknown {
  return JSON.parse(
    readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), "utf8"),
  );
}

test("shared replay helpers preserve draft output from main byte for byte", () => {
  const run = runFile.parse(fixture("draft-order"));
  const rules = draftRules.parse(fixture("draft-order-links"));
  const hash = (draft: string) =>
    createHash("sha256").update(draft).digest("hex");
  // These hashes come from running draft on these inputs at aae18fc.
  expect(hash(makeDraft(run))).toBe(
    "6dc0beac1f8d414aa1bb08c278a92e23cbf013b9177f95f7240ab3798df9242e",
  );
  expect(hash(makeDraft(run, rules))).toBe(
    "0be5a2c0f0923d3bd6d59827389d1db6ab0686600566bb2b24e46a959a756ef4",
  );
});
