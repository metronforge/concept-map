import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

async function openMap(
  page: Page,
  { example = "gcd", list = false, extraVariable = "" } = {},
) {
  const source = JSON.parse(
    readFileSync(`examples/${example}/map.json`, "utf8"),
  );
  if (extraVariable) source.scenarios[0].variables.push(extraVariable);
  if (list)
    source.scenarios[0].flow[0].set.a = Array(12).fill("abcdefghij".repeat(6));
  await page.goto("/integration/");
  await page.addStyleTag({ path: "css/concept-map.css" });
  await page.evaluate(async (map) => {
    const { ConceptMapElement } = await import("/assets/integration.js");
    const el = new ConceptMapElement();
    el.setAttribute("layout", "dagre");
    el.map = map;
    document.body.replaceChildren(el);
    await el.ready;
    await document.fonts.ready;
  }, source);
  return page.locator("concept-map");
}

test("previous values toggle from the keyboard and close on navigation", async ({
  page,
}) => {
  const root = await openMap(page);
  const a = root.locator('[data-variable="a"]');
  await expect(a.locator("strong")).toHaveText("48");
  await root.locator('[data-role="next"]').click();
  await expect(a.locator("strong")).toHaveText("18");
  const previous = a.getByRole("button", { name: "Previous value" });
  await previous.focus();
  await page.keyboard.press("Enter");
  await expect(previous).toBeFocused();
  await expect(previous).toHaveAttribute("aria-expanded", "true");
  await expect(a.locator("span")).toHaveText("48");
  await expect(a.locator("span")).toBeVisible();
  await page.keyboard.press("Space");
  await expect(previous).toBeFocused();
  await expect(a.locator("span")).toBeHidden();
  await page.keyboard.press("Enter");
  await root.locator('[data-role="next"]').click();
  await expect(previous).toHaveAttribute("aria-expanded", "false");
  await root.locator('[data-role="back"]').click();
  await expect(a.locator("strong")).toHaveText("18");
  await expect(a.locator("span")).toBeHidden();
});

test("replay clears the same rows and a new scenario stops the old flow", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const root = await openMap(page);
  // Read in the click's turn, before the first animated hop can start.
  const announcement = await root.evaluate((el) => {
    el.querySelector<HTMLButtonElement>('[data-mode="all"]')!.click();
    return el.querySelector("[data-map-status]")!.textContent;
  });
  expect(announcement).toContain("Whole map");
  await expect(root.locator("[data-map-status]")).toHaveText("a = 48, b = 18");
  const cells = root.locator(".state td");
  await expect(cells.first()).toContainText("48");
  const row = await cells.first().elementHandle();
  await root.locator('[data-role="replay"]').click();
  await expect(cells).toHaveText(["–", "–", "–"]);
  await expect(cells.first()).toContainText("48");
  expect(await row!.evaluate((el) => el.isConnected)).toBe(true);
  await root.locator('[data-scenario="gcd-5-0"]').click();
  await expect(cells).toHaveText(["–", "–", "–"]);
  await expect(cells).toHaveText(["5", "0", "–"]);
  await expect(root.locator('[data-role="flowlog"]')).toContainText(
    "gcd(5, 0) = 5",
    { timeout: 15000 },
  );
  await expect(cells).toHaveText(["5", "0", "–"]);
});

test("reduced motion renders the last hop without stale highlights", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const root = await openMap(page);
  await root.locator('[data-mode="all"]').click();
  await expect(root.locator(".state td")).toHaveText(["6", "0", "0"]);
  await expect(root.locator(".state .changed")).toHaveCount(0);
  await expect(root.locator(".state button")).toHaveCount(0);
});

test("a full list wraps at 320 pixels", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  const root = await openMap(page, { list: true });
  const cell = root.locator(".state td").first();
  await expect(cell).toContainText('["' + "abcdefghij".repeat(6) + '",');
  expect(
    await cell.evaluate(
      (el) =>
        el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight,
    ),
  ).toBe(true);
  const bounds = await root.locator(".panel.head").evaluate((panel) => {
    const head = panel.getBoundingClientRect();
    const table = panel.querySelector("table.state")!.getBoundingClientRect();
    return {
      left: table.left - head.left,
      right: head.right - table.right,
      overflow: panel.scrollWidth - panel.clientWidth,
    };
  });
  expect(bounds.left).toBeGreaterThanOrEqual(0);
  expect(bounds.right).toBeGreaterThanOrEqual(0);
  expect(bounds.overflow).toBeLessThanOrEqual(0);
});

for (const [example, width] of [
  ["agent", 1280],
  ["agent", 375],
  ["gcd", 375],
] as const) {
  test(`${example} at ${width}px keeps short variable names on one line at every step`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    const root = await openMap(page, { example });
    const names = root.locator(".state th");
    await expect(names).toHaveText(
      example === "agent" ? ["attempt", "decision"] : ["a", "b", "r"],
    );
    const scenarios = root.locator("[data-scenario]");
    for (const scenario of await scenarios.all()) {
      await scenario.click();
      const column = (await names.first().boundingBox())!.width;
      for (const step of await root.locator(".stepper [data-seg]").all()) {
        await step.click();
        await expect(step).toHaveAttribute("aria-current", "step");
        const headers = await names.evaluateAll((cells) =>
          cells.map((cell) => {
            const text = document.createRange();
            text.selectNodeContents(cell);
            return {
              lines: text.getClientRects().length,
              width: cell.getBoundingClientRect().width,
            };
          }),
        );
        expect(headers).toEqual(
          Array.from({ length: example === "agent" ? 2 : 3 }, () => ({
            lines: 1,
            width: column,
          })),
        );
      }
    }
  });
}

test("a 40-letter variable name wraps without widening the table", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 800 });
  const plain = await openMap(page);
  const width = (await plain.locator(".state").boundingBox())!.width;
  const name = "a".repeat(40);
  const root = await openMap(page, { extraVariable: name });
  const header = root.getByRole("rowheader", { name, exact: true });
  await expect(header).toBeVisible();
  const lines = await header.evaluate((cell) => {
    const text = document.createRange();
    text.selectNodeContents(cell);
    return text.getClientRects().length;
  });
  expect(lines).toBeGreaterThan(1);
  expect((await root.locator(".state").boundingBox())!.width).toBe(width);
});
