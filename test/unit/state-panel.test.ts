import { test, expect, vi } from "vitest";
import { resolvedFixture } from "./fixtures/map";
import { derive } from "../../src/model/frame";
import { initialState } from "../../src/model/state";
import { renderPanelParts, statusText } from "../../src/render/panel";
import { renderFigure } from "../../src/render/figure";
import { PanelDom } from "../../src/dom/panelDom";
import gcd from "../../examples/gcd/map.json" with { type: "json" };

function sample() {
  const map = resolvedFixture(),
    s = map.scenarios[0];
  s.variables = ["a", "b", "r"];
  s.flow![0].set = { a: 18, b: false };
  s.flow![1].set = { a: 12, b: false, r: [1, 2, "x"] };
  return map;
}

test("step rows follow declaration order and only changes are announced", () => {
  const map = sample(),
    frame = derive(map, initialState);
  const { head, more } = renderPanelParts(map, frame);
  expect(head).toContain('</table><div class="stepper"');
  expect(more).not.toContain("<table");
  expect(head).toContain("<caption>Variables</caption>");
  expect(head.match(/data-variable="."/g)).toEqual([
    'data-variable="a"',
    'data-variable="b"',
    'data-variable="r"',
  ]);
  expect(head).toContain('<th scope="row">b</th><td><strong>false</strong>');
  expect(head).toContain('aria-label="No value yet">–');
  expect(head).not.toContain("aria-expanded");
  expect(statusText(frame)).toMatch(/a = 18, b = false$/);
  const next = derive(map, { ...initialState, step: 1 });
  const html = renderPanelParts(map, next).head;
  expect(html).toContain('data-variable="a" class="changed"');
  expect(html).toContain(
    'aria-expanded="false">Previous value</button><span hidden>18</span>',
  );
  expect(html).toContain("<td>false</td>");
  expect(html).toContain("[1, 2, &quot;x&quot;]");
  expect(statusText(next)).toBe(
    `${next.panel.count}: ${next.panel.title}. a = 12, r = [1, 2, "x"]`,
  );
});

test("whole map starts empty and existing rows update even without logs", () => {
  const map = sample(),
    story = map.scenarios[0];
  const frame = derive(map, { ...initialState, mode: "all" });
  const html = renderPanelParts(map, frame).head;
  expect(html).toContain('</table><div class="flowbar"');
  expect(html.match(/>–</g)).toHaveLength(3);
  const rows = story.variables!.map(() => ({
    classList: { toggle: vi.fn() },
    cells: [{}, { innerHTML: "" }],
  }));
  const head = { querySelectorAll: () => rows },
    status = { textContent: "" };
  const panel = new PanelDom({
    querySelector: (q: string) =>
      q.includes("panel") ? head : q.includes("status") ? status : null,
  } as unknown as HTMLElement);
  const announcement = statusText(frame);
  status.textContent = announcement;
  panel.setLog([], story, 0);
  expect(status.textContent).toBe(announcement);
  panel.setLog([], story, 1);
  expect(status.textContent).toBe("a = 18, b = false");
  expect(rows[0].cells[1].innerHTML).toBe("<strong>18</strong>");
  story.flow![1].set = { a: 18 };
  panel.setLog([], story, 2);
  expect(status.textContent).toBe("a = 18, b = false");
  expect(rows[0].cells[1].innerHTML).toBe("18");
  panel.setLog([], story, 0);
  expect(rows[0].cells[1].innerHTML).toContain("–");
});

test("SSR and player produce identical escaped head markup", () => {
  const map = sample(),
    s = map.scenarios[0];
  s.variables = ['<"x'];
  s.flow![0].set = { '<"x': '"<tag>' };
  const strings = { variables: "<Values>" };
  const head = { innerHTML: "" },
    status = { textContent: "" };
  const panel = new PanelDom(
    {
      ownerDocument: { activeElement: null },
      querySelector: (q: string) =>
        q.includes("panel") ? head : q.includes("status") ? status : {},
    } as unknown as HTMLElement,
    strings,
  );
  vi.stubGlobal("HTMLElement", class {});
  try {
    panel.applyFrame(map, derive(map, initialState));
  } finally {
    vi.unstubAllGlobals();
  }
  expect(head.innerHTML).toContain("<caption>&lt;Values&gt;</caption>");
  expect(head.innerHTML).toContain('data-variable="&lt;&quot;x"');
  expect(head.innerHTML).toContain("<strong>&quot;&lt;tag&gt;</strong>");
  expect(renderFigure(map, { strings })).toContain(
    `data-role="panel">${head.innerHTML}</div>`,
  );
});

test("a map without variables retains the original markup and status", () => {
  const map = resolvedFixture(),
    frame = derive(map, initialState);
  const before = renderPanelParts(map, frame);
  expect(before.head).not.toContain("<table");
  expect(statusText(frame)).toBe(`${frame.panel.count}: ${frame.panel.title}`);
  map.scenarios[0].variables = [];
  expect(renderPanelParts(map, derive(map, initialState))).toEqual(before);
});

for (const [index, x, y] of [
  [0, 48, 18],
  [1, 5, 0],
])
  test(`Euclid's assignments for ${x}, ${y}`, () => {
    let a = x,
      b = y;
    const expected: unknown[] = [{ a, b }, undefined];
    while (b) {
      const r = a % b;
      a = b;
      b = r;
      expected.push({ r }, { a, b }, undefined);
    }
    expected.push(undefined);
    const story = gcd.scenarios[index];
    expect(story.variables).toEqual(["a", "b", "r"]);
    expect(story.flow.map((h) => h.set)).toEqual(expected);
  });
