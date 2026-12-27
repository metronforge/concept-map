import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";

for (const example of ["auto-waiting", "kitchen"])
  for (const width of [900, 375])
    test(`${example} preview keeps node text in bounds at ${width}px`, async ({
      page,
    }, info) => {
      const diagram = await openPreview(page, info, example, width);
      // Navigation also checks that the preview player works offline.
      await page.locator('[data-role="next"]').click();
      await expect(page.locator('[data-seg="1"]')).toHaveAttribute(
        "aria-current",
        "step",
      );
      const labels = diagram.locator("svg .node text");
      expect(await labels.count()).toBeGreaterThan(0);
      await expect.poll(() => labels.evaluateAll(textOutsideBoxes)).toEqual([]);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);

      const reachable = await diagram.evaluate((column) => {
        const svg = column.querySelector("svg")!;
        const host = column.getBoundingClientRect();
        const left = host.left + column.clientLeft;
        const right = left + column.clientWidth;
        column.scrollLeft = 0;
        const startsInside = svg.getBoundingClientRect().left >= left - 1;
        column.scrollLeft = column.scrollWidth;
        const endsInside = svg.getBoundingClientRect().right <= right + 1;
        return { startsInside, endsInside, scrolled: column.scrollLeft > 0 };
      });
      expect(reachable.startsInside).toBe(true);
      expect(reachable.endsInside).toBe(true);
      if (example === "auto-waiting" && width === 375)
        expect(reachable.scrolled).toBe(true);

      await page.locator('[data-mode="all"]').click();
      const cut = await diagram.evaluate((column) => {
        const { left, right } = column.getBoundingClientRect();
        return [...column.querySelectorAll(".node rect")].filter((node) => {
          const box = node.getBoundingClientRect();
          return box.left < left || box.right > right;
        }).length;
      });
      expect(cut).toBe(0);
    });

async function openPreview(
  page: Page,
  info: TestInfo,
  example: string,
  width: number,
  height = 800,
) {
  const file = info.outputPath(`${example}.html`);
  execFileSync(process.execPath, [
    "dist/dsl/cli.js",
    "preview",
    `examples/dsl/corpus/${example}.cmp`,
    "-o",
    file,
  ]);
  await page.setViewportSize({ width, height });
  await page.route("**/*", (route) => route.abort());
  await page.setContent(readFileSync(file, "utf8"));
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const diagram = page.locator("#map-host .map");
  await expect(diagram.locator("svg")).toBeVisible();
  return diagram;
}

for (const width of [900, 375])
  test(`kitchen plays its arrows and updates variables at ${width}px`, async ({
    page,
  }, info) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const diagram = await openPreview(page, info, "kitchen", width);
    const heat = page.locator('[data-variable="burner1.heat"] td');
    await page.locator('[data-mode="all"]').click();
    await expect(heat).toContainText("off");
    const dot = diagram.locator(".token");
    await expect(dot).toHaveAttribute("visibility", "visible");
    await expect
      .poll(() => dot.evaluate((circle) => getComputedStyle(circle).offsetPath))
      .toMatch(/^path/);
    await expect(heat).toContainText("high", { timeout: 15_000 });
  });

test("kitchen starts in the upper half of a phone in both modes", async ({
  page,
}, info) => {
  const diagram = await openPreview(page, info, "kitchen", 375, 740);
  for (const mode of ["step", "all"]) {
    const button = page.locator(`[data-mode="${mode}"]`);
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    // Measure from the document top even if clicking scrolls the button into view.
    expect(
      await diagram.evaluate(
        (el) => el.getBoundingClientRect().top + window.scrollY,
      ),
    ).toBeLessThan(370);
  }
});

function textOutsideBoxes(labels: (SVGElement | HTMLElement)[]): string[] {
  return labels.flatMap((label) => {
    if (!(label instanceof SVGTextElement) || !label.textContent) return [];
    const box = label.closest(".node")!.querySelector("rect")!.getBBox();
    const ink = label.getBBox();
    const epsilon = 1 / 64;
    const overflow =
      ink.x < box.x - epsilon ||
      ink.y < box.y - epsilon ||
      ink.x + ink.width > box.x + box.width + epsilon ||
      ink.y + ink.height > box.y + box.height + epsilon;
    return overflow ? [label.textContent] : [];
  });
}
