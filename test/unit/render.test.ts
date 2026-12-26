import { expect, test } from "vitest";
import { test as property, fc } from "@fast-check/vitest";
import { renderInline, escapeHtml, escapeMarks } from "../../src/render/inline";
import { renderSvg } from "../../src/render/svg";
import { renderPanel, statusText } from "../../src/render/panel";
import { renderConcepts, renderDeeper } from "../../src/render/concepts";
import { derive } from "../../src/model/frame";
import { initialState } from "../../src/model/state";
import { handMaps, resolvedFixture } from "./arbitraries/map";
const unicode = fc.string({ unit: "binary", maxLength: 100 });
/** Decode just our renderer's four entities, after removing its allowed tags. */
function text(html: string) {
  return html
    .replace(/<\/?(?:code|em|strong)>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&gt;/g, ">")
    .replace(/&lt;/g, "<")
    .replace(/&amp;/g, "&");
}
/** XML 1.0 Char production, independent of the renderer's escape table. */
function expectedXmlText(input: string): string {
  let result = "";
  for (const character of input) {
    const code = character.codePointAt(0)!;
    const allowed =
      code === 0x9 ||
      code === 0xa ||
      code === 0xd ||
      (code >= 0x20 && code <= 0xd7ff) ||
      (code >= 0xe000 && code <= 0xfffd) ||
      (code >= 0x10000 && code <= 0x10ffff);
    result += allowed ? character : "\uFFFD";
  }
  return result;
}
property.prop([unicode])(
  "literal text preserves XML characters and cannot create tags",
  (input) => {
    const html = renderInline(escapeMarks(input));
    expect(text(html)).toBe(expectedXmlText(input));
    expect(html).not.toMatch(/<[^>]*>/);
  },
);
property.prop([
  unicode,
  fc.string({ unit: "binary", minLength: 1, maxLength: 100 }),
  fc.string({ unit: "binary", minLength: 1, maxLength: 100 }),
  unicode.map((s) => s.replaceAll("`", "'")),
])(
  "code, emphasis and strong preserve each XML character",
  (plain, strong, em, code) => {
    const authored = `${escapeMarks(plain)}\n**${escapeMarks(strong)}**\n*${escapeMarks(em)}*\n\`${code}\``;
    const html = renderInline(authored);
    expect(text(html)).toBe(
      [plain, strong, em, code].map(expectedXmlText).join("\n"),
    );
    expect(html.replace(/<\/?(?:code|em|strong)>/g, "")).not.toContain("<");
  },
);
test("inline examples, nesting, unmatched delimiters and literal builtin", () => {
  expect(renderInline("**strong *em* end** and `*literal*\\x` <builtin>")).toBe(
    "<strong>strong <em>em</em> end</strong> and <code>*literal*\\x</code> &lt;builtin&gt;",
  );
  expect(renderInline("*em **strong** end*")).toBe(
    "<em>em <strong>strong</strong> end</em>",
  );
  expect(renderInline("unclosed `code **strong")).toBe(
    "unclosed `code **strong",
  );
  expect(renderInline("\\*literal\\* \\` \\\\ \\x")).toBe("*literal* ` \\ \\x");
  expect(renderInline('<img src="x" onerror="fail()">')).toBe(
    "&lt;img src=&quot;x&quot; onerror=&quot;fail()&quot;&gt;",
  );
});
property.prop([unicode])(
  "SVG attributes, labels and panel plain text escape untrusted strings",
  (value) => {
    const m = resolvedFixture(),
      unsafe = `<"&${value}`;
    m.title = unsafe;
    m.nodes.a.label = unsafe;
    m.nodes.a.tag = unsafe;
    m.lanes.client.label = unsafe;
    m.frames.outer.label = unsafe;
    m.edges.ab.path = unsafe;
    m.callouts[unsafe] = ["a"];
    m.edges.ab.label = { at: [50, 60], text: unsafe };
    const svg = renderSvg(m);
    expect(svg).toContain(escapeHtml(unsafe));
    expect(svg).not.toContain(unsafe);
    m.scenarios[0].label = unsafe;
    m.definitions.call.term = unsafe;
    m.scenarios[0].steps[0].sources[0].label = unsafe;
    m.scenarios[0].steps[0].sources[0].url = unsafe;
    m.scenarios[0].steps[0].deeper[0].title = unsafe;
    m.scenarios[0].steps[0].deeper[0].href = unsafe;
    m.scenarios[0].steps[0].title = unsafe;
    m.code.call.title = unsafe;
    m.code.call.lines = [unsafe];
    m.scenarios[0].steps[0].text = escapeMarks(unsafe);
    const panel = renderPanel(m, derive(m, initialState));
    expect(panel).toContain(escapeHtml(unsafe));
    expect(panel).not.toContain(unsafe);
  },
);
test("SVG starts with initial frame classes, stable group order and permanent callouts", () => {
  const m = resolvedFixture(),
    svg = renderSvg(m);
  expect(svg).toContain('data-node="a"');
  expect(svg).toContain('class="node cur"');
  expect(svg).toContain('class="node ghost"');
  expect(svg).toContain('data-edge="ab"');
  expect(svg).toContain('data-callout="1"');
  const indexes = [
    "data-map-layers",
    "data-map-edges",
    "data-map-nodes",
    "data-map-edge-labels",
    "data-map-badges",
    "data-map-token",
    "data-map-callouts",
  ].map((s) => svg.indexOf(s));
  expect(indexes.every((i) => i >= 0)).toBe(true);
  expect(indexes).toEqual(indexes.slice().sort((a, b) => a - b));
});
test("panel markup keeps step details before controls, all-step list before flow log", () => {
  const m = resolvedFixture();
  m.scenarios[0].steps[1].log = ["step call"];
  m.scenarios[0].steps[1].code = "call";
  m.scenarios[0].steps[1].fix = "fix";
  const panel = renderPanel(
    m,
    derive(m, { scenario: 0, step: 1, mode: "step" }),
  );
  const indexes = [
    'class="log"',
    'class="fix"',
    'class="code"',
    'class="refs"',
    'class="stepper"',
  ].map((s) => panel.indexOf(s));
  expect(indexes.every((i) => i >= 0)).toBe(true);
  expect(indexes).toEqual(indexes.slice().sort((a, b) => a - b));
  expect(panel).toContain('data-role="back"');
  expect(panel).toContain('aria-current="step"');
  const all = renderPanel(m, derive(m, { scenario: 0, step: 0, mode: "all" }));
  expect(all.indexOf('class="all"')).toBeLessThan(
    all.indexOf('data-role="flowlog"'),
  );
  expect(all).toContain('data-go="1"');
});
test("panel controls are real buttons; the live status carries only count and title", () => {
  const [, m] = handMaps();
  const last = m.scenarios[0].steps.length - 1;
  const frame = derive(m, { scenario: 0, step: last, mode: "step" });
  const panel = renderPanel(m, frame);
  expect(panel).toMatch(
    /<button type="button"[^>]*data-role="nextscenario">Short<\/button>/,
  );
  expect(panel).not.toContain('href="#"');
  expect(statusText(frame)).toBe(`${frame.panel.count}: ${frame.panel.title}`);
  const all = derive(m, { scenario: 0, step: 0, mode: "all" });
  expect(statusText(all)).toMatch(/^Whole map · /);
});
test("concept rows are not tab stops; their link and button are", () => {
  const html = renderConcepts(resolvedFixture());
  expect(html).toMatch(/<li data-nodes="[^"]*">/);
  expect(html).not.toContain("tabindex");
});
test("concept references resolve stable step ids to numeric DOM positions", () => {
  const m = resolvedFixture();
  expect(renderConcepts(m)).toContain('data-step="0"');
  expect(renderConcepts(m)).toContain('data-nodes="a"');
  expect(renderConcepts(m)).toContain("Step 1");
  expect(renderDeeper(m)).toContain('href="/more/"');
  expect(renderDeeper(m)).toContain("Learn more");
});

property.prop([unicode])(
  "concept and deeper renderers escape plain labels and attributes",
  (value) => {
    const m = resolvedFixture(),
      unsafe = `<"&${value}`;
    m.concepts[0].label = unsafe;
    m.definitions.call.term = unsafe;
    m.concepts[0].items[0].source = { label: unsafe, url: unsafe };
    m.concepts[0].items[0].short = escapeMarks(unsafe);
    m.deeper[0] = {
      title: unsafe,
      href: unsafe,
      why: escapeMarks(unsafe),
    };
    for (const html of [renderConcepts(m), renderDeeper(m)]) {
      expect(html).toContain(escapeHtml(unsafe));
      expect(html).not.toContain(unsafe);
    }
  },
);
