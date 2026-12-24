import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { check, layout, layoutNarrow } from "../../src/layout/index";
import { dagreEngine } from "../../src/layout/dagre";
import { expectPageSize } from "./helpers/panel-labels";

async function show(
  page: Page,
  mode: "engine" | "host" | "resolved",
  id = "gcd",
  width = 390,
) {
  const source = JSON.parse(readFileSync(`examples/${id}/map.json`, "utf8"));
  const wide = await layout(source, dagreEngine);
  await page.setViewportSize({ width, height: 1000 });
  await page.goto("/integration/");
  await page.addStyleTag({ path: "css/concept-map.css" });
  await page.addStyleTag({
    content: `
    body { margin: 0 16px; font-size: 16px }
    concept-map .map-figure { margin-inline: 0 }
  `,
  });
  let offered: { map: typeof wide; em: number } | undefined;
  await page.exposeFunction("hostNarrow", async (map: unknown, em: number) => {
    const result = await layoutNarrow(map, dagreEngine, em);
    if (result) offered = { map: result, em };
    return result;
  });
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
    offered: () => offered,
    root: page.locator("concept-map"),
    svg: page.locator(".map svg"),
    wide: "0 0 " + wide.viewBox.join(" "),
  };
}

async function expectNarrow(
  page: Page,
  drawing: Awaited<ReturnType<typeof show>>,
  visibility: "visible" | "hidden",
) {
  const { root, svg, wide } = drawing;
  await expect(svg).toHaveAttribute("font-size", /.+/);
  await expect(root).toHaveAttribute("data-requests", "1");
  const candidate = JSON.parse((await root.getAttribute("data-candidate"))!);
  expect(candidate).not.toBeNull();
  await expect(svg).toHaveAttribute("viewBox", "0 0 " + candidate.join(" "));
  await expect(svg).not.toHaveAttribute("viewBox", wide);
  await expect(root.locator("[data-map-edge-labels]")).toHaveCSS(
    "visibility",
    visibility,
  );

  const size = await expectPageSize(page);
  expect(size.width).toBeLessThanOrEqual(
    (await svg.evaluate((el) => el.parentElement!.clientWidth)) + 1,
  );
}

for (const mode of ["engine", "host"] as const)
  test(`gcd: ${mode} supplies a narrow drawing and restores the wide one`, async ({
    page,
  }) => {
    const drawing = await show(page, mode, "gcd", 490);
    const { root, svg, wide } = drawing;
    await expectNarrow(page, drawing, "visible");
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

test("coffee keeps wide geometry and visible arrow labels at 390 px", async ({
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

test("coffee at 490 px shows the narrow retry with arrow labels in the step panel", async ({
  page,
}) => {
  const drawing = await show(page, "engine", "coffee", 490);
  const { root } = drawing;
  await expectNarrow(page, drawing, "hidden");
  const labels = root.locator(".arrow-labels");
  await expect(labels).toBeVisible();
  await expect(labels).toContainText("Order");
  await root.locator('[data-role="next"]').click();
  await expect(labels).toContainText("Make coffee");
});

test("gcd at 450 px rejects a converged drawing only after scaling repeat numbers", async ({
  page,
}) => {
  const { root, svg, wide, offered } = await show(page, "host", "gcd", 450);
  await expect(root).toHaveAttribute("data-candidate", /^\[/);
  await expect(root).toHaveAttribute("data-requests", "1");
  const { map, em } = offered()!;
  const textSize = map.viewBox.at(-2)! / em;
  expect(textSize).toBeGreaterThan(10.5);
  expect(check(map, map).hard).toBe(0);
  const report = check(map, map, { textSize });
  expect(report.hard).toBe(1);
  expect(report.steps.steps).toContainEqual(
    expect.objectContaining({
      a: "repeat:0:turn-1",
      b: "repeat:0:turn-2",
      band: "defect",
    }),
  );
  await expect(svg).toHaveAttribute("viewBox", wide);
  await expect(svg).not.toHaveAttribute("font-size");
  await expect(root.locator("[data-map-edge-labels]")).toHaveCSS(
    "visibility",
    "visible",
  );
});
