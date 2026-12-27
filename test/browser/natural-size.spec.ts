import { readFileSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import fc from "fast-check";
import type { ResolvedMap } from "../../src/schema";
import { layoutNarrow } from "../../src/layout/index";
import { converge } from "../../src/layout/layout-narrow";
import { dagreEngine } from "../../src/layout/dagre";
import { expectPageSize } from "./helpers/panel-labels";
import { resolvedFixture } from "../unit/fixtures/map";

// These unit cases need no page. At four em, a 100-unit drawing starts at 25.
async function trial(widths: number[], natural = 100) {
  const map = resolvedFixture();
  const drawing = (w: number): ResolvedMap => ({ ...map, viewBox: [w, 200] });
  let calls = 0;
  const result = await converge(drawing(natural), 4, async () =>
    drawing(widths[calls++]),
  );
  return { width: result?.viewBox.at(-2), calls };
}

test("the first stop in six draws decides convergence", async () => {
  const sequence = fc.array(fc.integer({ min: 50, max: 165 }), {
    minLength: 7,
    maxLength: 7,
  });
  await fc.assert(
    fc.asyncProperty(sequence, async (widths) => {
      const previous = [100, ...widths];
      const stop = widths
        .slice(0, 6)
        .findIndex(
          (w, i) => 2 * w > 300 || 50 * Math.abs(w - previous[i]) < previous[i],
        );
      expect(await trial(widths)).toEqual({
        width: stop < 0 || widths[stop] > 150 ? undefined : widths[stop],
        calls: stop < 0 ? 6 : stop + 1,
      });
    }),
  );
});

test("natural fit, strict 2% change, growth cap and last permitted draw", async () => {
  expect(await trial([], 42)).toEqual({ width: 42, calls: 0 });
  expect(await trial([101, 160])).toEqual({ width: 101, calls: 1 });
  expect(await trial([102, 160])).toEqual({ width: undefined, calls: 2 });
  expect(await trial([150, 150])).toEqual({ width: 150, calls: 2 });
  expect(await trial([151, 150])).toEqual({ width: undefined, calls: 1 });
  const prefix = [110, 120, 110, 120, 110];
  expect(await trial([...prefix, 111, 120])).toEqual({ width: 111, calls: 6 });
  expect(await trial([...prefix, 120, 120])).toEqual({
    width: undefined,
    calls: 6,
  });
});

test("at 39 em relations and coffee converge only without arrow labels", async () => {
  for (const [id, width] of [
    ["relations", 519.5],
    ["coffee", 361],
  ] as const) {
    const source = JSON.parse(readFileSync(`examples/${id}/map.json`, "utf8"));
    expect(await layoutNarrow(source, dagreEngine, 39)).toBeUndefined();
    for (const edge of Object.values(source.edges)) delete edge.label;
    const panel = await layoutNarrow(source, dagreEngine, 39);
    expect(panel?.viewBox.at(-2)).toBe(width);
  }
});

async function show(page: Page, natural: number, fontSize: number) {
  await page.goto("/integration/");
  await page.addStyleTag({ path: "css/concept-map.css" });
  await page.addStyleTag({
    content: `body > div{container-type:inline-size} .map-figure{display:block;margin:0} body{font-size:${fontSize}px;margin:0}`,
  });
  const map = resolvedFixture();
  map.nodes.a.tag = "Tag";
  map.nodes.b.mono = true;
  map.viewBox = [natural, 200];
  map.nodes.b.box = [natural - 60, 10, 50, 30];
  map.edges.ab.path = `M60 25 H${natural - 60}`;
  map.edges.ab.badge = [natural / 2, 25];
  map.edges.ab.label = { text: "Go", at: [natural / 2, 60] };
  await page.evaluate(async (map) => {
    const { mount } = await import("/assets/integration.js");
    const csp = document.createElement("meta");
    csp.httpEquiv = "Content-Security-Policy";
    csp.content = "style-src-attr 'none'";
    document.head.append(csp);
    const host = document.createElement("div");
    document.body.replaceChildren(host);
    mount(host, map);
    await document.fonts.ready;
  }, map);
}

test("node labels keep their measured ratio to arrow labels", async ({
  page,
}) => {
  await show(page, 240, 16);
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    const { text } = await expectPageSize(page);
    const arrow = text.find((t) => t.arrow)!.size;
    const nodes = text.filter((t) => t.units === 12.5);
    expect(nodes).toHaveLength(2);
    expect(text.some((t) => t.units === 9.5)).toBe(true);
    for (const node of nodes)
      expect(
        Math.abs(node.size / arrow / (12.5 / 10.5) - 1),
      ).toBeLessThanOrEqual(0.02);
  }
});

for (const fontSize of [16, 20])
  for (const natural of [240, 1800])
    test(`map ${natural} keeps ${fontSize}px page text when it overflows`, async ({
      page,
    }) => {
      await show(page, natural, fontSize);
      for (const viewport of [1280, 390, 1280]) {
        await page.setViewportSize({ width: viewport, height: 1000 });
        const actual = await expectPageSize(page);
        const full = (natural * fontSize) / 10.5;
        if (full < actual.reach) expect(actual.attr).toBeCloseTo(full, 4);
        else expect(actual.attr).toBeLessThan(full);
        expect(actual.inline).toBeNull();
        expect(Math.abs(actual.width - actual.attr)).toBeLessThan(1);
        expect(actual.font).toBe(fontSize);
        expect(actual.text.length).toBeGreaterThanOrEqual(3);
        if (natural === 240 && viewport === 1280)
          expect(actual.centered).toBeLessThan(1);
        if (natural === 1800 && viewport === 390)
          expect(actual.reach).toBeGreaterThan(viewport);
      }
      // Host CSS still overrides the SVG presentation attribute under CSP.
      await page.addStyleTag({
        content: ".map-ui .map svg { width: 200px; max-width: 100%; }",
      });
      expect(
        await page
          .locator(".map svg")
          .evaluate((el) => el.getBoundingClientRect().width),
      ).toBeCloseTo(200, 0);
    });

test("the map area follows the first current node to the far right", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 1000 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await show(page, 1800, 16);
  const node = page.locator('.node[data-node="b"] rect');
  expect(
    await node.evaluate((el) => el.getBoundingClientRect().left),
  ).toBeGreaterThan(390);
  await page.locator('[data-role="next"]').click();
  await expect
    .poll(() =>
      node.evaluate((el) => {
        const { left, right } = el.getBoundingClientRect();
        return left >= 0 && right <= innerWidth;
      }),
    )
    .toBe(true);
});

test("coffee at 39 em keeps page text and moves arrows into the panel", async ({
  page,
}) => {
  const source = JSON.parse(readFileSync("examples/coffee/map.json", "utf8"));
  await page.setViewportSize({ width: 626, height: 1000 });
  await page.goto("/integration/");
  await page.addStyleTag({ path: "css/concept-map.css" });
  // 624 px of content and two 1 px borders. Give the wide label a real conflict.
  await page.addStyleTag({
    content: `body { margin: 0; font-size: 16px }
      concept-map { width: 626px }
      .map-ui .etext { letter-spacing: 120px }`,
  });
  await page.evaluate(async (source) => {
    const { ConceptMapElement } = await import("/assets/integration.js");
    const el = new ConceptMapElement();
    el.setAttribute("layout", "dagre");
    el.map = source;
    document.body.replaceChildren(el);
    await el.ready;
    await document.fonts.ready;
  }, source);
  const svg = page.locator(".map svg");
  await expect(svg).toHaveAttribute("viewBox", "0 0 361 114");
  expect(await svg.evaluate((el) => el.parentElement!.clientWidth / 16)).toBe(
    39,
  );
  await expect(page.locator("[data-map-edge-labels]")).toHaveAttribute(
    "aria-hidden",
    "true",
  );
  await expect(page.locator(".arrow-labels")).toContainText("Order");
  const actual = await expectPageSize(page);
  expect(actual).toMatchObject({ font: 16, narrow: true });
  await page.locator('[data-role="next"]').click();
  await expect(page.locator(".arrow-labels")).toContainText("Make coffee");
});
