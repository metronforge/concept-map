import { expect, test } from "vitest";
import { locatorName } from "../../../src/dsl/cli/draft/locator-name.js";

test.each([
  ["Save", "Save"],
  ["Folder:266293e6-256f-435a-a0a5-aef37965ad64", "Folder"],
  [
    "locator('.c-form-row__state-indicator').first()",
    "form row state indicator",
  ],
  ["locator('#fileElem')", "file elem"],
  ["locator('text=Entry to drop into')", "Entry to drop into"],
  ["locator('button:has-text(\"OK\")')", "OK"],
  ["locator('[aria-label=\"Close\"]')", "Close"],
  ["locator('a[href=\"http://bing.google.com\"]')", "link"],
  ["locator('.list').locator('> li').nth(1)", "li 2"],
  ["locator('.rows .row').last()", "row (last)"],
  ["locator('.message:visible')", "message"],
  ["locator('*')", "locator('*')"],
])("names %s", (label, name) => {
  expect(locatorName(label)).toBe(name);
});
