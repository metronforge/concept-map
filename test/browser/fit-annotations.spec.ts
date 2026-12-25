import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { calloutAnchors } from "../../src/layout/node-attachments";
import { boundedPolylines } from "../../src/layout/stages/paths";
import { segmentCircleGap, type Vec } from "../../src/layout/stages/plane";
import { derive } from "../../src/model/frame";
import { renderFigure } from "../../src/render/figure";
import type { ResolvedMap } from "../../src/schema";

const book: { id: string; map: ResolvedMap }[] = JSON.parse(
  readFileSync("test/fixtures/book-maps.json", "utf8"),
);

async function column(page: Page, width: number) {
  await page.setViewportSize({ width, height: 900 });
  await page.addStyleTag({ path: "css/concept-map.css" });
  await page.addStyleTag({
    content: "body { margin: 0; font-size: 16px; container-type: inline-size }",
  });
}

function checkArrows(map: ResolvedMap) {
  function check(edge: string, at: Vec) {
    const { lines } = boundedPolylines(map.edges[edge].path);
    const gaps = lines.flatMap((line) =>
      line
        .slice(1)
        .map((b, i) => segmentCircleGap(line[i], b, { at, radius: 0 })),
    );
    expect(Math.min(...gaps), edge).toBeLessThanOrEqual(2);
  }
  for (const [id, edge] of Object.entries(map.edges))
    if (edge.badge) check(id, edge.badge);
  for (const scenario of map.scenarios)
    for (const repeat of scenario.repeatBadges ?? [])
      check(repeat.edge, repeat.at);
}

async function markers(page: Page, map: ResolvedMap) {
  return page.evaluate(async (map) => {
    const { mount } = await import("/assets/integration.js");
    const player = mount(document.body, map, {
      fit: true,
      reducedMotion: true,
    });
    await document.fonts.ready;
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
    const svg = document.querySelector(".map svg")!;
    const circles = (selector: string) =>
      [...svg.querySelectorAll<SVGCircleElement>(selector)].map((c) => ({
        x: Number(c.getAttribute("cx")),
        y: Number(c.getAttribute("cy")),
        radius: c.getBBox().width / 2,
      }));
    player.dispatch({ type: "mode", mode: "all" });
    const scenarios = map.scenarios.map((_, index) => {
      player.dispatch({ type: "scenario", index });
      return circles(".badge circle");
    });
    svg
      .querySelectorAll(".callout")
      .forEach((group) => group.setAttribute("data-callout-active", ""));
    return {
      drawn: player.map,
      scenarios,
      callouts: circles(".callout circle"),
    };
  }, map);
}

for (const { id, map } of book.filter((m) => ["0-1", "2-4"].includes(m.id))) {
  test(`${id} keeps marker geometry in a 338px column`, async ({ page }) => {
    await page.goto("/integration/");
    await page.evaluate(() => document.body.replaceChildren());
    await column(page, 340);
    const { drawn, scenarios, callouts } = await markers(page, map);
    expect(await page.locator(".map").evaluate((el) => el.clientWidth)).toBe(
      338,
    );
    checkArrows(drawn);
    expect(callouts.length).toBeGreaterThan(0);
    const boxes = Object.fromEntries(
      Object.entries(map.nodes).map(([id, node]) => [id, node.box]),
    );
    expect(callouts).toEqual(
      calloutAnchors(map, 10.5, boxes).map(({ at: [x, y] }) => ({
        x,
        y,
        radius: 8,
      })),
    );
    scenarios.forEach((circles, scenario) => {
      const frame = derive(drawn, { scenario, mode: "all", step: 0 });
      expect(circles.length).toBeGreaterThan(0);
      expect(circles).toEqual(
        frame.badges.map(({ x, y }) => ({ x, y, radius: 8 })),
      );
    });
  });

  test(`${id} uses the wide figure for heading and tag styles`, async ({
    page,
  }) => {
    await page.setContent(renderFigure(map) + renderFigure(map, { fit: true }));
    await column(page, 1000);
    await page.addStyleTag({
      content: ".map-figure { grid-template-columns: 479px minmax(0,1fr) }",
    });
    const styles = await page.locator("figure").evaluateAll((figures) =>
      figures.map((figure) => ({
        width: figure.getBoundingClientRect().width,
        column: figure.querySelector(".map")!.clientWidth - 12,
        text: [
          ...figure.querySelectorAll(".node text.tag, .lane text, .frame text"),
        ].map((el) => {
          const { fontFamily, letterSpacing } = getComputedStyle(el);
          return { fontFamily, letterSpacing };
        }),
      })),
    );
    expect(styles[0].width).toBeGreaterThan(860);
    expect(styles[0].column).toBe(465);
    expect(styles[0].text.length).toBeGreaterThan(0);
    expect(styles[1]).toEqual(styles[0]);
  });

  test(`${id} fits the column without a script`, async ({ page }) => {
    await page.setContent(renderFigure(map, { fit: true }));
    await column(page, 340);
    const svg = page.locator(".map svg");
    expect(await svg.evaluate((el) => el.parentElement!.clientWidth)).toBe(338);
    expect((await svg.boundingBox())!.width).toBeCloseTo(338, 1);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(340);
  });
}
