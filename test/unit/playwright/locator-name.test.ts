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
  ["locator('.list').locator('> li').nth(1)", "li 2 in list"],
  ["locator('.rows .row').last()", "row (last)"],
  ["locator('.message:visible')", "message"],
  ["locator('*')", "locator('*')"],
  // An attribute names an element that has nothing better.
  ["locator('[data-index-count]')", "index count"],
  ["locator('[data-index-entry]:visible')", "index entry"],
  ["locator('section[aria-labelledby=\"what-you-see\"]')", "what you see"],
  ["locator('[data-mode=\"all\"]')", "mode all"],
  ["locator('[data-role=\"next\"]')", "next"],
  ["locator('[aria-current=\"step\"]')", "current step"],
  ["locator('[data-scenario][aria-pressed=\"true\"]')", "scenario pressed"],
  ["locator('.node[data-node=\"fresh\"]')", "node fresh"],
  ["locator('input[type=\"text\"]')", "text input"],
  ["locator('li[tabindex]')", "li"],
  // A link says where it goes, without a host, a query or a long path.
  ["locator('nav a[href=\"/part/two/\"]')", "link to /part/two/"],
  ["locator('a[href=\"https://host.test/a?token=x#y\"]')", "link to /a"],
  ["locator('a[href=\"host.test/a\"]')", "link"],
  [
    "locator('a[href=\"/a-long-folder/another-long-folder/frames.ts\"]')",
    "link to frames.ts",
  ],
  // The name of the outer element tells equal inner elements apart.
  [
    "locator('[data-entry=\"wait\"]').locator('[data-meaning]')",
    "meaning in entry wait",
  ],
  [
    "locator('[data-change]').nth( 1).locator('[data-before]')",
    "before in change 2",
  ],
  ["locator('.save > button')", "button in save"],
  ["locator('#main [data-mode=\"all\"]')", "mode all in main"],
  // A filter does not name another element.
  ["locator('.row').filter({ hasText: 'Two frames' })", "row with Two frames"],
  ["locator('div').filter({ hasText: /^Test Page$/ })", "div with Test Page"],
  ["locator('.row').filter({ hasText: /a|b/ })", "row"],
  [
    "locator('.row').filter({ has: locator('text=\"Entry\"') }).locator('.link')",
    "link in row with Entry",
  ],
])("names %s", (label, name) => {
  expect(locatorName(label)).toBe(name);
});
