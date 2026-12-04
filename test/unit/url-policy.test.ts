import { expect, test } from "vitest";
import { isSafeUrl } from "../../src/render/url";
import {
  derive,
  initialState,
  renderConcepts,
  renderDeeper,
  renderPanelParts,
} from "../../src/index";
import { resolvedMaps } from "./fixtures/maps";

const unsafe = [
  "javascript:alert(1)",
  "JaVaScRiPt:alert(1)",
  " \u0001javascript:alert(1)",
  "java\tscript:alert(1)",
  "java\nscript:alert(1)",
  "\u0000javascript:alert(1)",
  "data:text/html,<script>alert(1)</script>",
  "vbscript:msgbox(1)",
  "file:///etc/passwd",
  "x-custom:open",
];
const safe = [
  "https://example.com/a?b=1#c",
  "HTTP://example.com",
  "mailto:someone@example.com",
  "//example.com/path",
  "/docs/page",
  "./page",
  "../page",
  "page.html",
  "?q=1",
  "#section",
  "",
  "/path/javascript:alert(1)",
  "https://example.com/?x=javascript:alert(1)",
];

test.each(unsafe)("refuses %j", (url) => expect(isSafeUrl(url)).toBe(false));
test.each(safe)("allows %j", (url) => expect(isSafeUrl(url)).toBe(true));

/** A book map whose every link kind points at `url`. */
function linked(url: string) {
  const map = structuredClone(resolvedMaps()[0].map);
  for (const group of map.concepts)
    for (const item of group.items) if (item.source) item.source.url = url;
  for (const d of map.deeper) d.href = url;
  for (const block of Object.values(map.code ?? {}))
    if (block.source) block.source.url = url;
  for (const scenario of map.scenarios)
    for (const step of scenario.steps) {
      for (const s of step.sources ?? []) s.url = url;
      for (const d of step.deeper ?? []) d.href = url;
    }
  return map;
}

function everyLink(map: ReturnType<typeof linked>): string {
  const parts = [renderConcepts(map), renderDeeper(map)];
  map.scenarios.forEach((scenario, s) =>
    scenario.steps.forEach((_, i) => {
      const frame = derive(map, { ...initialState, scenario: s, step: i });
      const panel = renderPanelParts(map, frame);
      parts.push(panel.head, panel.more);
    }),
  );
  return parts.join("");
}

test.each(unsafe)("SSR renders no link for %j in any leaf kind", (url) => {
  const html = everyLink(linked(url));
  expect(html).not.toMatch(/href=/);
  expect(html).not.toMatch(/javascript|vbscript|data:text/i);
  expect(html).toContain('class="unsafe-link"');
});

test("safe links keep their escaped href in every leaf kind", () => {
  const url = 'https://example.com/?a=1&b="2"';
  const html = everyLink(linked(url));
  const hrefs = html.match(/href="[^"]*"/g) ?? [];
  expect(hrefs.length).toBeGreaterThan(5);
  for (const href of hrefs)
    expect(href).toBe('href="https://example.com/?a=1&amp;b=&quot;2&quot;"');
  expect(html).not.toContain("unsafe-link");
});
