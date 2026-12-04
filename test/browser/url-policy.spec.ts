import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { ResolvedMapSchema } from "../../src/schema";

const attack = "javascript:window.__pwned=1";

test("mounted maps never link to an unsafe URL, at mount or after steps", async ({
  page,
}) => {
  const map = ResolvedMapSchema.parse(
    JSON.parse(readFileSync("test/fixtures/map.json", "utf8")),
  );
  for (const scenario of map.scenarios)
    for (const step of scenario.steps) {
      step.sources = [{ label: "evil source", url: attack }];
      step.deeper = [
        { title: "evil deeper", href: " JaVa\tScRiPt:window.__pwned=1" },
      ];
    }
  map.deeper = [{ title: "evil", href: attack, why: "x" }];
  await page.goto("/integration/");
  const hrefs = await page.evaluate(async (map) => {
    const { mount } = await import("/assets/integration.js");
    document.body.replaceChildren();
    const host = document.createElement("div");
    document.body.append(host);
    const player = mount(host, map, { reducedMotion: true });
    const seen: string[] = [];
    const collect = () =>
      document
        .querySelectorAll("[href]")
        .forEach((a) => seen.push(a.getAttribute("href") ?? ""));
    collect();
    for (let i = 0; i < 4; i++) {
      document.querySelector<HTMLButtonElement>("[data-role=next]")?.click();
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      collect();
    }
    document
      .querySelectorAll<HTMLElement>(".unsafe-link")
      .forEach((span) => span.click());
    void player;
    return seen;
  }, map);
  expect(hrefs.filter((h) => /script|data:/i.test(h))).toEqual([]);
  expect(await page.locator(".unsafe-link").count()).toBeGreaterThan(0);
  expect(
    await page.evaluate(() => (window as { __pwned?: number }).__pwned),
  ).toBeUndefined();
});
