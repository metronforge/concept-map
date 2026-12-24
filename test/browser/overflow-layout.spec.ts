import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { layout, layoutNarrow } from "../../src/layout/index";
import { dagreEngine } from "../../src/layout/dagre";
import { expectPageSize } from "./helpers/panel-labels";

async function show(
  page: Page,
  mode: "engine" | "host" | "resolved",
  id = "gcd",
  margin = 16,
) {
  const source = JSON.parse(readFileSync(`examples/${id}/map.json`, "utf8"));
  const wide = await layout(source, dagreEngine);
  await page.setViewportSize({
    width: mode === "host" ? 490 : 390,
    height: 1000,
  });
  await page.goto("/integration/");
  await page.addStyleTag({ path: "css/concept-map.css" });
  await page.addStyleTag({
    content: `
    body { margin: 0 ${margin}px; font-size: 16px }
    concept-map .map-figure { margin-inline: 0 }
  `,
  });
  await page.exposeFunction("hostNarrow", (map: unknown, width: number) =>
    layoutNarrow(map, dagreEngine, width),
  );
  await page.evaluate(
    async ({ mode, source, wide }) => {
      const { ConceptMapElement, NarrowLayout } =
        await import("/assets/integration.js");
      const element = new ConceptMapElement();
      element.style.width = "100%";
      const get = NarrowLayout.prototype.get;
      let observing = false;
      NarrowLayout.prototype.get = function (width) {
        if (!observing) {
          observing = true;
          const load = this.load.bind(this);
          this.load = async (em, signal) => {
            element.dataset.requests = String(
              Number(element.dataset.requests ?? 0) + 1,
            );
            const map = await load(em, signal);
            element.dataset.candidate = JSON.stringify(map?.viewBox ?? null);
            return map;
          };
        }
        return get.call(this, width);
      };
      if (mode === "engine") element.setAttribute("layout", "dagre");
      else {
        element.layout = async () => wide;
        element.narrowLayout = (map, width) => window.hostNarrow(map, width);
      }
      element.map = mode === "resolved" ? wide : source;
      document.body.replaceChildren(element);
      await element.ready;
      await document.fonts.ready;
      for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
    },
    { mode, source, wide },
  );
  return {
    root: page.locator("concept-map"),
    svg: page.locator(".map svg"),
    wide: "0 0 " + wide.viewBox.join(" "),
  };
}

for (const mode of ["engine", "host"] as const)
  test(`gcd: ${mode} supplies a narrow drawing and restores the wide one`, async ({
    page,
  }) => {
    // At 390 px the engine can use the panel retry with a 368 px column.
    // The host only offers the labelled layout, which needs a wider column.
    const { root, svg, wide } = await show(
      page,
      mode,
      "gcd",
      mode === "engine" ? 10 : 16,
    );
    await expect(svg).toHaveAttribute("font-size", /.+/);
    await expect(root).toHaveAttribute("data-requests", "1");
    const candidate = JSON.parse((await root.getAttribute("data-candidate"))!);
    expect(candidate).not.toBeNull();
    await expect(svg).toHaveAttribute("viewBox", "0 0 " + candidate.join(" "));
    await expect(svg).not.toHaveAttribute("viewBox", wide);
    await expect(root.locator("[data-map-edge-labels]")).toHaveCSS(
      "visibility",
      mode === "engine" ? "hidden" : "visible",
    );
    if (mode === "engine")
      await expect(root.locator(".arrow-labels")).toContainText("Start");
    const size = await expectPageSize(page);
    expect(size.width).toBeLessThanOrEqual(
      (await svg.evaluate((el) => el.parentElement!.clientWidth)) + 1,
    );
    const ink = await svg.locator(".node text").evaluateAll((labels) =>
      labels.map((label) => {
        const box = label.closest(".node")!.querySelector("rect")!.getBBox();
        const text = (label as SVGTextElement).getBBox();
        return {
          label: label.textContent,
          inside:
            text.width > 0 &&
            text.height > 0 &&
            text.x >= box.x &&
            text.y >= box.y &&
            text.x + text.width <= box.x + box.width &&
            text.y + text.height <= box.y + box.height,
        };
      }),
    );
    expect(ink).toHaveLength(5);
    expect(ink.filter((item) => !item.inside)).toEqual([]);
    await root.locator('[data-role="next"]').click();
    const next = root.locator('[data-role="next"]');
    await next.focus();
    const table = root.locator(".state");
    const values = await table.innerText();
    const status = root.locator("[data-map-status]");
    const announcement = await status.textContent();
    await page.setViewportSize({ width: 800, height: 1000 });
    await expect(svg).toHaveAttribute("viewBox", wide);
    await expect(next).toBeFocused();
    expect(await table.innerText()).toEqual(values);
    expect(await status.textContent()).toEqual(announcement);
    await expect(root).toHaveAttribute("data-requests", "1");
  });

test("gcd keeps the wide drawing when the panel retry has overlapping numbers at 356 px", async ({
  page,
}) => {
  const { root, svg, wide } = await show(page, "engine");
  await expect(root).toHaveAttribute("data-candidate", "null");
  await expect(root).toHaveAttribute("data-requests", "1");
  await expect(svg).toHaveAttribute("viewBox", wide);
  await expect(root.locator("[data-map-edge-labels]")).toHaveCSS(
    "visibility",
    "visible",
  );
});

test("coffee keeps wide geometry and visible arrow labels after non-convergence", async ({
  page,
}) => {
  const { root, svg, wide } = await show(page, "engine", "coffee");
  await expect(root).toHaveAttribute("data-candidate", "null");
  await expect(svg).toHaveAttribute("viewBox", wide);
  await expect(root.locator("[data-map-edge-labels]")).toHaveCSS(
    "visibility",
    "visible",
  );
  expect((await expectPageSize(page)).narrow).toBe(false);
});

test("resolved geometry makes no width request", async ({ page }) => {
  const { root, svg, wide } = await show(page, "resolved");
  await expect(svg).toHaveAttribute("viewBox", wide);
  expect(await root.getAttribute("data-requests")).toBeNull();
});
