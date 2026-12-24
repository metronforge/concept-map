import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import type { ResolvedMap } from "../../src/schema";
import { renderFigure } from "../../src/render/figure";
import { dagreEngine } from "../../src/layout/dagre";
import { layout, layoutNarrow } from "../../src/layout/index";

const book: { id: string; map: ResolvedMap }[] = JSON.parse(
  readFileSync("test/fixtures/book-maps.json", "utf8"),
);

async function column(page: Page, width: number) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto("/integration/");
  await page.addStyleTag({ path: "css/concept-map.css" });
  await page.addStyleTag({
    content: `body { margin:0; font-size:16px; container-type:inline-size }
              concept-map { width: 100% }`,
  });
  await page.evaluate(() => document.body.replaceChildren());
}

async function inspect(page: Page, minimum = 10.5, server = false) {
  const drawing = await page.locator(".map svg").evaluate(
    async (element, { floor, server }) => {
      await document.fonts.ready;
      for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
      const svg = element as SVGSVGElement;
      const scale = svg.getScreenCTM()!.a;
      const width = svg.getBoundingClientRect().width;
      const ratio = server
        ? svg.viewBox.baseVal.width / (width - 1 / 64)
        : 1 / scale;
      const minUnits = Math.ceil(floor * 64 * ratio) / 64;
      const text = [...svg.querySelectorAll("text")].map((label) => {
        const node = label.closest(".node");
        const units = label.matches(".tag") ? 9.5 : node ? 12.5 : 10.5;
        const px = parseFloat(getComputedStyle(label).fontSize) * scale;
        return {
          label: label.textContent,
          px,
          expected: Math.max(units, minUnits) * scale,
        };
      });
      return {
        count: text.length,
        // Computed font sizes are serialized as rounded CSS decimals.
        wrong: text.filter(
          (t) => t.px < floor - 0.0001 || Math.abs(t.px - t.expected) > 0.001,
        ),
        width,
        column: svg.parentElement!.clientWidth,
        natural: (svg.viewBox.baseVal.width * 16) / 10.5,
        page: document.documentElement.scrollWidth,
        screen: innerWidth,
      };
    },
    { floor: minimum, server },
  );
  expect(drawing.count).toBeGreaterThan(0);
  expect(drawing.wrong).toEqual([]);
  expect(drawing.column).toBe(drawing.screen - 2); // two 1px borders
  const expected = Math.min(drawing.natural, drawing.column);
  expect(drawing.width).toBeCloseTo(expected, 1);
  expect(drawing.page).toBeLessThanOrEqual(drawing.screen);
}

async function contained(page: Page, map: ResolvedMap) {
  const overflow = await page.locator(".map-ui").evaluate(async (root, map) => {
    const { checkNodeText, createNodeTextMeasurer } =
      await import("/assets/integration.js");
    return checkNodeText(map, map, await createNodeTextMeasurer(root, map));
  }, map);
  expect(overflow).toEqual([]);
}

for (const { id, map } of book.filter((m) => ["0-1", "2-4"].includes(m.id))) {
  for (const mode of ["mount", "hydrate", "element"] as const) {
    test(`${id} fits before and after resizing with ${mode}`, async ({
      page,
    }) => {
      await column(page, 338);
      if (mode === "hydrate") {
        await page.evaluate(
          (html) => {
            document.body.innerHTML = html;
          },
          renderFigure(map, { fit: true }),
        );
        await inspect(page, 10.5, true);
      }
      const kept = await page.evaluate(
        async ({ mode, map }) => {
          const { mount, ConceptMapElement } =
            await import("/assets/integration.js");
          if (mode === "element") {
            const el = new ConceptMapElement();
            el.setAttribute("fit", "");
            el.map = map;
            document.body.append(el);
            await el.ready;
          } else {
            const svg = document.querySelector(".map svg");
            mount(document.body, map, { fit: true });
            if (mode === "hydrate")
              return svg === document.querySelector(".map svg");
          }
          return true;
        },
        { mode, map },
      );
      expect(kept).toBe(true);
      for (const width of [338, 465, 716, 338]) {
        await page.setViewportSize({ width, height: 900 });
        await inspect(page);
        await contained(page, map);
      }
    });
  }
}

test("the boolean attribute toggles fit and respects a host minimum", async ({
  page,
}) => {
  await column(page, 338);
  const map = book.find((m) => m.id === "0-1")!.map;
  await page.evaluate(async (map) => {
    const { ConceptMapElement } = await import("/assets/integration.js");
    const el = new ConceptMapElement();
    el.style.setProperty("--cmap-min-text", "12px");
    el.map = map;
    document.body.append(el);
    await el.ready;
  }, map);
  const svg = page.locator(".map svg");
  const natural = await svg.evaluate((el) => el.getBoundingClientRect().width);
  expect(natural).toBeGreaterThan(338);
  for (const enabled of [true, false]) {
    await page.locator("concept-map").evaluate(async (el, on) => {
      el.toggleAttribute("fit", on);
      await el.ready;
    }, enabled);
    if (enabled) await inspect(page, 12);
    else
      expect(await svg.evaluate((el) => el.getBoundingClientRect().width)).toBe(
        natural,
      );
  }
});

test("a clean narrow drawing wins", async ({ page }) => {
  await column(page, 456);
  const source = JSON.parse(readFileSync("examples/gcd/map.json", "utf8"));
  const wide = await layout(source, dagreEngine);
  const narrow = await layoutNarrow(source, dagreEngine, 454 / 16);
  expect(narrow).toBeDefined();
  expect(narrow!.viewBox).not.toEqual(wide.viewBox);
  await page.evaluate(
    async ({ wide, narrow }) => {
      const { mount } = await import("/assets/integration.js");
      mount(document.body, wide, {
        fit: true,
        narrowLayout: async (width) => {
          document.body.dataset.width = String(width);
          return narrow;
        },
      });
    },
    { wide, narrow },
  );
  await expect(page.locator("body")).toHaveAttribute(
    "data-width",
    String(454 / 16),
  );
  await expect(page.locator(".map svg")).toHaveAttribute(
    "viewBox",
    "0 0 " + narrow!.viewBox.join(" "),
  );
});

test("MapPlayer fits the fallback", async ({ page }) => {
  await column(page, 338);
  const map = book.find((m) => m.id === "2-4")!.map;
  await page.evaluate(async (map) => {
    const { MapPlayer, renderFigure } = await import("/assets/integration.js");
    document.body.innerHTML = renderFigure(map);
    new MapPlayer(document.querySelector("figure")!, map, {
      fit: true,
      narrowLayout: async (width) => {
        document.body.dataset.width = String(width);
        return undefined;
      },
    });
  }, map);
  await expect(page.locator("body")).toHaveAttribute("data-width", "21");
  await inspect(page);
  await expect(page.locator(".map svg")).not.toHaveAttribute("font-size");
});
