import { expect, test, type Locator, type Page } from "@playwright/test";

test.use({ viewport: { width: 375, height: 740 } });

const wide = {
  format: 3,
  id: "wide-route",
  title: "A wide route",
  viewBox: [1000, 100],
  layers: { activity: { label: "Activity" } },
  nodes: {
    a: { label: "Start", layer: "activity", box: [20, 24, 60, 36] },
    b: { label: "End", layer: "activity", box: [920, 24, 60, 36] },
  },
  edges: { ab: { from: "a", to: "b", path: "M80 42H920" } },
  scenarios: [
    {
      id: "trip",
      label: "Trip",
      steps: [
        {
          id: "go",
          title: "Cross the map",
          text: "Follow the arrow.",
          show: ["a", "b"],
          current: ["a", "b"],
          edges: ["ab"],
        },
      ],
      flow: [
        { node: "a", step: "go" },
        { node: "b", step: "go", edge: "ab" },
      ],
    },
  ],
};

async function openWide(page: Page, reduced = false) {
  await page.emulateMedia({
    reducedMotion: reduced ? "reduce" : "no-preference",
  });
  await page.goto("/integration/");
  await page.addStyleTag({ path: "css/concept-map.css" });
  await page.addStyleTag({ content: ".map-ui .map { overflow-x: auto }" });
  await page.evaluate(async (map) => {
    const { ConceptMapElement } = await import("/assets/integration.js");
    const element = new ConceptMapElement();
    element.map = map;
    document.body.replaceChildren(element);
    await element.ready;
    await document.fonts.ready;
  }, wide);
  const area = page.locator("concept-map .map");
  expect(
    await area.evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeGreaterThan(600);
  return area;
}

async function playWholeMap(page: Page) {
  await page
    .locator('[data-mode="all"]')
    .evaluate((button: HTMLElement) => button.click());
}

function samplePlayback(area: Locator, stepScroll = false) {
  return area.evaluate(
    (el, stepScroll) =>
      new Promise<{
        samples: number;
        misses: number;
        scrolled: boolean;
        pageMoved: boolean;
      }>((resolve, reject) => {
        const token = el.querySelector(".token")!;
        const start = performance.now();
        const x = window.scrollX,
          y = window.scrollY;
        let samples = 0,
          misses = 0,
          shown = false,
          scrolled = false,
          pageMoved = false;
        const sample = () => {
          if (performance.now() - start > 12_000)
            return reject(new Error("Playback did not finish"));
          pageMoved ||= window.scrollX !== x || window.scrollY !== y;
          if (token.getAttribute("visibility") === "visible") {
            shown = true;
            scrolled ||= el.scrollLeft > 0;
            if (performance.now() - start >= 300) {
              const box = el.getBoundingClientRect();
              const dot = token.getBoundingClientRect();
              samples++;
              if (
                dot.left < box.left - 1 ||
                dot.right > box.right + 1 ||
                dot.top < box.top - 1 ||
                dot.bottom > box.bottom + 1
              )
                misses++;
            }
          } else if (shown)
            return resolve({ samples, misses, scrolled, pageMoved });
          requestAnimationFrame(sample);
        };
        if (stepScroll) el.scrollTo({ left: 240, behavior: "smooth" });
        (document.querySelector('[data-mode="all"]') as HTMLElement).click();
        requestAnimationFrame(sample);
      }),
    stepScroll,
  );
}

test("follows every frame of a wide playback without scrolling the page", async ({
  page,
}) => {
  const result = await samplePlayback(await openWide(page));
  expect(result.samples).toBeGreaterThan(10);
  expect(result).toMatchObject({ misses: 0, scrolled: true, pageMoved: false });
});

for (const readerInput of ["vertical wheel", "tap"] as const)
  test(`keeps following after a ${readerInput} over the map`, async ({
    page,
  }) => {
    const area = await openWide(page);
    await page.addStyleTag({ content: "body { padding-bottom: 100vh }" });
    await area.hover();
    const playback = samplePlayback(area, readerInput === "tap");
    await expect(area.locator(".token")).toHaveAttribute(
      "visibility",
      "visible",
    );
    if (readerInput === "vertical wheel") await page.mouse.wheel(0, 40);
    else {
      await page.mouse.down();
      await page.mouse.up();
    }
    const result = await playback;
    expect(result.samples).toBeGreaterThan(10);
    expect(result).toMatchObject({
      misses: 0,
      scrolled: true,
      pageMoved: readerInput === "vertical wheel",
    });
  });

test("wheel yields control until replay", async ({ page }) => {
  const area = await openWide(page);
  const token = area.locator(".token");
  await playWholeMap(page);
  await expect(token).toHaveAttribute("visibility", "visible");
  await area.evaluate((el) => {
    el.dispatchEvent(new WheelEvent("wheel", { deltaX: 120 }));
    el.scrollLeft = 120;
  });
  await expect(token).toHaveAttribute("visibility", "hidden", {
    timeout: 12_000,
  });
  expect(await area.evaluate((el) => el.scrollLeft)).toBe(120);
  await page
    .locator('[data-role="replay"]')
    .evaluate((button: HTMLElement) => button.click());
  await expect
    .poll(() => area.evaluate((el) => el.scrollLeft))
    .toBeGreaterThan(400);
});

test("reduced motion keeps the map scroll offset", async ({ page }) => {
  const area = await openWide(page, true);
  await area.evaluate((el) => {
    el.scrollLeft = 120;
  });
  await playWholeMap(page);
  expect(await area.evaluate((el) => el.scrollLeft)).toBe(120);
});

test("destroy cancels following during playback", async ({ page }) => {
  const area = await openWide(page);
  await playWholeMap(page);
  await expect(area.locator(".token")).toHaveAttribute("visibility", "visible");
  const offset = await area.evaluate(async (el) => {
    document.querySelector("concept-map")!.player.destroy();
    const dot = el.querySelector(".token")!;
    el.scrollLeft = 0;
    // Make a stale callback observable even though destroy normally hides the dot.
    dot.setAttribute("visibility", "visible");
    dot.setAttribute("cx", "930");
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
    return el.scrollLeft;
  });
  expect(offset).toBe(0);
});
