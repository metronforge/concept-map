import { expect, test, type Page } from "@playwright/test";
import agent from "../../examples/agent/map.json" with { type: "json" };
import { polylines } from "../../src/layout/stages/paths.js";
import { orthogonal } from "../../src/layout/stages/orthogonal.js";
import { paintReport } from "./paint-check.js";

async function open(page: Page, width: number) {
  await page.setViewportSize({ width, height: 1000 });
  await page.goto("/integration/");
  await page.addStyleTag({ path: "css/concept-map.css" });
  await page.addStyleTag({
    content:
      "body{margin:16px;font:16px sans-serif} .map-ui.map-figure{display:block;margin:0}",
  });
  await page.evaluate(
    async (source) => {
      const { ConceptMapElement } = await import("/assets/integration.js");
      const diagram = new ConceptMapElement();
      diagram.style.display = "block";
      diagram.setAttribute("layout", "dagre");
      diagram.map = source;
      document.body.replaceChildren(diagram);
      await diagram.ready;
      await document.fonts.ready;
      for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
    },
    { ...agent, layout: { routing: "right-angled" } },
  );
}

async function expectRightAngles(page: Page) {
  const paths = await page
    .locator("g.edge > path[d]")
    .evaluateAll((edges) => edges.map((path) => path.getAttribute("d")!));
  expect(paths).toHaveLength(Object.keys(agent.edges).length);
  expect(
    paths.filter(
      (path) => !polylines(path, true).every((line) => orthogonal(line)),
    ),
  ).toEqual([]);
}

async function expectSeparateTracks(page: Page) {
  const gap = await page
    .locator("g.edge[data-edge=ask] > path")
    .evaluate((one: SVGPathElement) => {
      const other = document.querySelector<SVGPathElement>(
        "g.edge[data-edge=blocked] > path",
      )!;
      const a = one.getPointAtLength(one.getTotalLength() / 2);
      const b = other.getPointAtLength(other.getTotalLength() / 2);
      return Math.hypot(a.x - b.x, a.y - b.y);
    });
  expect(gap).toBeGreaterThanOrEqual(12);
}

function sampleTravel(page: Page) {
  return page.evaluate(
    () =>
      new Promise<{ samples: number; maxError: number }>((resolve, reject) => {
        const token = document.querySelector<SVGCircleElement>(".token")!;
        const probe = document.createElement("div");
        const paths = new Map(
          [
            ...document.querySelectorAll<SVGPathElement>("g.edge > path[d]"),
          ].map((path) => {
            probe.style.offsetPath = `path("${path.getAttribute("d")}")`;
            return [probe.style.offsetPath, path];
          }),
        );
        const started = performance.now();
        let samples = 0;
        let maxError = 0;
        let played = false;
        const sample = () => {
          if (performance.now() - started > 20_000)
            return reject(new Error("Playback did not finish"));
          const visible = token.getAttribute("visibility") === "visible";
          const motionPath = token.style.offsetPath;
          if (visible && motionPath) {
            const path = paths.get(motionPath);
            if (!path)
              return reject(
                new Error("The dot is using a different path from the arrow"),
              );
            const offset = getComputedStyle(token).offsetDistance;
            const distance = Number.parseFloat(offset);
            if (!Number.isFinite(distance))
              return reject(new Error("The dot has no travel distance"));
            const p = path.getPointAtLength(
              offset.endsWith("%")
                ? (path.getTotalLength() * distance) / 100
                : distance,
            );
            const point = new DOMPoint(p.x, p.y).matrixTransform(
              path.getScreenCTM()!,
            );
            const box = token.getBoundingClientRect();
            maxError = Math.max(
              maxError,
              Math.hypot(
                point.x - box.x - box.width / 2,
                point.y - box.y - box.height / 2,
              ),
            );
            samples++;
          }
          if (!visible && played) return resolve({ samples, maxError });
          played ||= visible;
          requestAnimationFrame(sample);
        };
        document.querySelector<HTMLElement>('[data-mode="all"]')!.click();
        requestAnimationFrame(sample);
      }),
  );
}

for (const width of [1280, 375]) {
  test(`agent arrows stay orthogonal and clear at ${width}px`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await open(page, width);
    await expectSeparateTracks(page);
    for (const scenario of agent.scenarios) {
      await page.locator(`[data-scenario="${scenario.id}"]`).click();
      for (const [index] of scenario.steps.entries()) {
        const segment = page.locator(`[data-seg="${index}"]`);
        await segment.click();
        await expect(segment).toHaveAttribute("aria-current", "step");
        await expectRightAngles(page);
        const paint = await paintReport(page);
        expect([
          ...paint.labels.labels,
          ...paint.labels.lines,
          ...paint.labels.boxes,
          ...paint.steps.labels,
        ]).toEqual([]);
      }
    }
    await page.locator(`[data-scenario="${agent.scenarios[1].id}"]`).click();
    const travel = await sampleTravel(page);
    expect(travel.samples).toBeGreaterThan(5);
    expect(travel.maxError).toBeLessThanOrEqual(1);
  });
}
