import { test, expect } from "@playwright/test";
import { resolvedFixture } from "../unit/fixtures/map.js";

test("clicking the example's current step seeks its audio and resumes following", async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Chromium audio playback");
  await page.goto("/examples/clock/");
  const play = page.getByRole("button", { name: "Play", exact: true });
  const slider = page.locator("#time");
  const current = page.locator("[data-seg][aria-current='step']");
  await expect(current).toHaveAttribute("data-seg", "0");
  await play.click();
  const elapsed = () =>
    slider.evaluate((input) => Number((input as HTMLInputElement).value));
  // Click well before the second step starts at 2000 ms.
  await expect.poll(elapsed, { intervals: [50] }).toBeGreaterThan(600);
  await page.locator('[data-mode="step"]').click();
  await current.click();
  expect(await elapsed()).toBeLessThan(500);
  await expect.poll(elapsed).toBeGreaterThan(500);
  // The restarted clock must eventually advance the map as well as the audio.
  await expect(current).toHaveAttribute("data-seg", "1", { timeout: 10_000 });
});

test("only controls that interrupt following emit a change for the current step", async ({
  page,
}) => {
  await page.goto("/integration/");
  const map = resolvedFixture();
  const story = map.scenarios[0];
  story.variables = ["revision"];
  story.flow!.forEach((hop, i) => {
    hop.set = { revision: i + 1 };
  });
  const events = await page.evaluate(async (map) => {
    const { mount, timeline } = await import("/assets/integration.js");
    const player = mount(document.querySelector("#browser"), map);
    const line = timeline(map);
    const handle = player.follow(line, () => line.steps[1].start);
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => resolve()),
    );
    const log: unknown[] = [];
    player.root.addEventListener("mapchange", (event) => {
      log.push({ ...(event as CustomEvent).detail, active: handle.active });
    });
    const press = (selector: string) =>
      player.root.querySelector<HTMLButtonElement>(selector)!.click();
    press('[data-mode="step"]');
    press(".state button");
    const keptFollowing = handle.active;
    press('[data-seg="1"]');
    press('[data-seg="1"]');
    return { keptFollowing, log };
  }, map);
  expect(events).toEqual({
    keptFollowing: true,
    log: [{ scenario: 0, step: 1, mode: "step", active: false }],
  });
});
