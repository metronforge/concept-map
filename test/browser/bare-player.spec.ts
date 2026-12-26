import { readFileSync } from "node:fs";
import { layout } from "../../src/layout/index";
import { dagreEngine } from "../../src/layout/dagre";
import { expectPageSize } from "./helpers/panel-labels";
import { expect, test } from "@playwright/test";

for (const resolved of [false, true])
  test(
    resolved
      ? "a wide resolved drawing keeps page text and scrolls in the map area"
      : "a bare element fits the narrow coffee drawing at page text size",
    async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 1000 });
      if (resolved) {
        const wide = await layout(
          JSON.parse(readFileSync("examples/coffee/map.json", "utf8")),
          dagreEngine,
        );
        await page.route("**/bare-player.json", (route) =>
          route.fulfill({ json: wide }),
        );
      }
      await page.goto("/bare-player.html");
      const svg = page.locator("concept-map .map svg");
      if (!resolved) await expect(svg).toHaveAttribute("font-size", /.+/);
      const figure = page.locator("concept-map figure");
      await expect(figure).toHaveCSS(
        "grid-template-areas",
        '"bar" "head" "map" "more"',
      );
      await expect(figure).toHaveCSS("margin-inline-start", "0px");
      await expect(figure).toHaveCSS("margin-inline-end", "0px");
      const { figureInset, drawingInset, overflow, ends } =
        await figure.evaluate(async (element) => {
          await document.fonts.ready;
          const svg = element.querySelector(".map svg")!;
          const figureWidth = element.getBoundingClientRect().width;
          const reachableEnds = (area: Element, drawing: Element) => {
            const inside = area.getBoundingClientRect();
            const box = () => drawing.getBoundingClientRect();
            area.scrollLeft = 0;
            const left = box().left >= inside.left;
            area.scrollLeft = area.scrollWidth;
            const right = box().right <= inside.right;
            return { left, right, scrolls: area.scrollLeft > 0 };
          };
          return {
            figureInset: document.body.clientWidth - figureWidth,
            drawingInset: figureWidth - svg.getBoundingClientRect().width,
            overflow: document.scrollingElement!.scrollWidth - innerWidth,
            ends: reachableEnds(element.querySelector(".map")!, svg),
          };
        });
      expect(figureInset).toBeCloseTo(0, 0);
      expect((await expectPageSize(page)).narrow).toBe(!resolved);
      expect(overflow).toBe(0);
      expect(ends).toEqual({ left: true, right: true, scrolls: resolved });
      if (resolved) expect(drawingInset).toBeLessThan(0);
      else expect(drawingInset).toBeGreaterThanOrEqual(-1);
    },
  );

test("a bare element uses two columns on a wide page", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto("/bare-player.html");
  await expect(page.locator("concept-map figure")).toHaveCSS(
    "grid-template-areas",
    '"map head" "map more"',
  );
});

test("a bare element respects the native hidden attribute", async ({
  page,
}) => {
  await page.goto("/bare-player.html");
  const host = page.locator("concept-map");
  await expect(host.locator("figure")).toBeVisible();
  await host.evaluate((element) => element.setAttribute("hidden", ""));
  await expect(host).toBeHidden();
});

test("host rules override the element and figure defaults", async ({
  page,
}) => {
  await page.goto("/bare-player.html");
  await page.evaluate(() => {
    const hostStyle = document.createElement("style");
    hostStyle.textContent = `
      concept-map { display: inline-block; container-type: normal; }
      figure { margin-inline: 12px; }
    `;
    document.head.prepend(hostStyle);
  });
  const host = page.locator("concept-map");
  await expect(host).toHaveCSS("display", "inline-block");
  await expect(host).toHaveCSS("container-type", "normal");
  await expect(host.locator("figure")).toHaveCSS("margin-inline-start", "12px");
  await expect(host.locator("figure")).toHaveCSS("margin-inline-end", "12px");
});
