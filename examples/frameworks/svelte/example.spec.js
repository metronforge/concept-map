import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";

test("Svelte URL and object maps mount, then unmount cleans up", async ({
  page,
}) => {
  await page.goto("/");
  const map = page.locator("concept-map");
  await expect(map.locator("figure")).toBeVisible();
  await page.getByRole("button", { name: "Use object" }).click();
  await expect(map.locator("figure")).toBeVisible();
  await expect(map).not.toHaveAttribute("src");
  expect(await map.evaluate((element) => element.map?.title)).toBe(
    "Fixture map",
  );
  await page.evaluate(() => {
    window.detachedMap = document.querySelector("concept-map");
  });
  await page.getByRole("button", { name: "Hide map" }).click();
  await expect(map).toHaveCount(0);
  expect(
    await page.evaluate(
      () =>
        !window.detachedMap.isConnected &&
        window.detachedMap.player === undefined,
    ),
  ).toBe(true);
});

test("Svelte server markup keeps its figure when the element connects", async ({
  page,
}) => {
  const html = execFileSync("node", ["server.mjs"], {
    cwd: import.meta.dirname,
    encoding: "utf8",
  });
  await page.goto("/");
  const preserved = await page.evaluate(async (html) => {
    const wrapper = document.createElement("div");
    wrapper.innerHTML = html;
    const element = wrapper.querySelector("concept-map");
    const figure = element.querySelector("figure");
    document.body.append(element);
    await element.ready;
    return figure === element.querySelector("figure") && !!element.player;
  }, html);
  expect(preserved).toBe(true);
});
