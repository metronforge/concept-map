import { expect, test, type Page } from "@playwright/test";
import { layout } from "../../src/layout/index.js";
import { dagreEngine } from "../../src/layout/dagre.js";
import { renderFigure } from "../../src/render/figure.js";
import agent from "../../examples/agent/map.json" with { type: "json" };

async function open(page: Page) {
  await page.goto("/integration/");
  await page.addStyleTag({ path: "css/concept-map.css" });
  await page.emulateMedia({ reducedMotion: "reduce" });
}

for (const width of [1280, 390]) {
  test(`legend stays under the map at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await open(page);
    const source = structuredClone(agent);
    source.edgeKinds.feedback.label = "W".repeat(80);
    await page.evaluate(
      async (map) => {
        const { ConceptMapElement } = await import("/assets/integration.js");
        const element = new ConceptMapElement();
        // The integration page fixes every concept-map at 700px.
        element.style.width = "auto";
        element.setAttribute("layout", "dagre");
        element.map = map;
        document.body.replaceChildren(element);
        await element.ready;
        await document.fonts.ready;
        for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
      },
      { ...source, legend: true },
    );
    const list = page.locator("figure > section > .map + ul.legend");
    await expect(list).toBeVisible();
    await expect(list.getByRole("listitem")).toHaveText([
      "Approved",
      "Rejected",
      "W".repeat(80),
    ]);
    const map = await page.locator(".map").boundingBox();
    expect((await list.boundingBox())!.y).toBeGreaterThanOrEqual(
      map!.y + map!.height,
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  });
}

async function mountBoth(page: Page) {
  await open(page);
  const map = { ...(await layout(agent, dagreEngine)), legend: true as const };
  const kept = await page.evaluate(
    async ({ html, map }) => {
      const { mount } = await import("/assets/integration.js");
      document.body.innerHTML = `<div id="server">${html}</div><div id="fresh"></div>`;
      const host = document.querySelector<HTMLElement>("#server")!;
      const list = host.querySelector(".legend");
      mount(host, map);
      mount(document.querySelector<HTMLElement>("#fresh")!, map);
      await document.fonts.ready;
      return !!list && host.querySelector(".legend") === list;
    },
    { html: renderFigure(map), map },
  );
  expect(kept).toBe(true);
}

test("legend survives hydration and matches mounted arrows and host colours", async ({
  page,
}) => {
  await mountBoth(page);
  const list = page.locator("#server .legend");
  await expect(list).toHaveCount(1);
  expect(await page.locator("#fresh .legend").innerHTML()).toBe(
    await list.innerHTML(),
  );
  const position = () =>
    list.evaluate((el) => el.getBoundingClientRect().top + scrollY);
  const before = await position();
  for (const color of ["rgb(46, 125, 79)", "rgb(18, 86, 120)"]) {
    await expect(page.locator('#server [data-edge="allowed"] path')).toHaveCSS(
      "stroke",
      color,
    );
    const sample = list.locator('[data-kind="approved"] svg');
    await expect(sample.locator("path").first()).toHaveCSS("stroke", color);
    await expect(sample.locator("path").last()).toHaveCSS("fill", color);
    await page
      .locator("#server figure")
      .evaluate((el: HTMLElement) =>
        el.style.setProperty("--cmap-edge-kind-approved", "#125678"),
      );
  }
  await page.locator('#server [data-seg="3"]').click();
  expect(await position()).toBe(before);
});
