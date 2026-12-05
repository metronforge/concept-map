import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { ResolvedMapSchema } from "../../src/schema";

const resolvedFixture = () =>
  ResolvedMapSchema.parse(
    JSON.parse(readFileSync("test/fixtures/map.json", "utf8")),
  );

// Real fonts, painted circle bounds and reduced-motion playback need a browser.
for (const count of [2, 3])
  for (const mode of ["step", "all"] as const)
    for (const reducedMotion of [false, true])
      test(`${count} node visits remain readable in ${mode}, reduced motion ${reducedMotion}`, async ({
        page,
      }) => {
        const map = resolvedFixture();
        map.callouts = {};
        const scenario = map.scenarios[0];
        scenario.display.nodeBadges = true;
        scenario.repeatBadges = [];
        scenario.steps = Array.from({ length: count }, (_, i) => ({
          ...scenario.steps[0],
          id: `visit-${i}` as (typeof scenario.steps)[0]["id"],
          edges: [],
        }));
        scenario.flow = scenario.steps.map((step) => ({
          node: step.current[0],
          step: step.id,
          log: [],
        }));
        await page.emulateMedia({
          reducedMotion: reducedMotion ? "reduce" : "no-preference",
        });
        await page.goto("/integration/");
        await page.addStyleTag({ path: "css/concept-map.css" });
        const observations = await page.evaluate(
          async ({ map, mode }) => {
            const { mount } = await import("/assets/integration.js");
            document.body.replaceChildren();
            const host = document.createElement("div");
            host.style.width = "960px";
            document.body.append(host);
            const player = mount(host, map);
            await document.fonts.ready;
            const observations = [];
            for (let step = 0; step < map.scenarios[0].steps.length; step++) {
              player.dispatch({ type: "go", step });
              if (mode === "all") player.dispatch({ type: "mode", mode });
              const badges = [
                ...host.querySelectorAll<SVGGElement>(".badge"),
              ].map((badge) => {
                const circle = badge.querySelector("circle")!;
                const text = badge.querySelector("text")!;
                const bounds = circle.getBoundingClientRect();
                const label = text.getBoundingClientRect();
                return {
                  number: text.textContent,
                  current: badge.classList.contains("cur"),
                  circle: {
                    x: bounds.x,
                    y: bounds.y,
                    width: bounds.width,
                    height: bounds.height,
                  },
                  textFits:
                    label.width > 0 &&
                    label.height > 0 &&
                    label.left >= bounds.left &&
                    label.right <= bounds.right &&
                    label.top >= bounds.top &&
                    label.bottom <= bounds.bottom,
                };
              });
              observations.push({
                badges,
                reduced: player.reducedMotion,
                visited: host
                  .querySelector('[data-node="a"]')!
                  .classList.contains("visit"),
                animations: host
                  .querySelector("svg")!
                  .getAnimations({ subtree: true }).length,
              });
            }
            return observations;
          },
          { map, mode },
        );
        for (const [step, observation] of observations.entries()) {
          const visible = mode === "all" ? count : step + 1;
          expect(observation.reduced).toBe(reducedMotion);
          expect(observation.badges.map((badge) => badge.number)).toEqual(
            Array.from({ length: visible }, (_, i) => String(i + 1)),
          );
          expect(observation.badges.map((badge) => badge.current)).toEqual(
            Array.from(
              { length: visible },
              (_, i) => mode === "step" && i === step,
            ),
          );
          for (const [i, badge] of observation.badges.entries()) {
            expect(badge.textFits).toBe(true);
            expect(badge.circle.width).toBeGreaterThan(0);
            for (const other of observation.badges.slice(i + 1))
              expect(other.circle.x + other.circle.width).toBeLessThan(
                badge.circle.x,
              );
          }
          if (reducedMotion) {
            expect(observation.animations).toBe(0);
            expect(observation.visited).toBe(mode === "all");
          }
        }
        // Keep the mounted player alive to exercise real pointer and keyboard
        // events through SVG text and circle descendants, not dispatch calls.
        for (let step = count - 1; step >= 0; step--) {
          const badge = page.locator(`.badge[data-go="${step}"]`);
          if (step % 2) await badge.locator("text").click();
          else
            await badge.locator("circle").click({ position: { x: 3, y: 8 } });
          await expect(page.locator(`[data-seg="${step}"]`)).toHaveAttribute(
            "aria-current",
            "step",
          );
          await expect(page.locator('[data-mode="step"]')).toHaveAttribute(
            "aria-pressed",
            "true",
          );
        }
        for (const key of ["Enter", "Space"]) {
          await page.locator('[data-mode="all"]').click();
          const badge = page.locator('.badge[data-go="1"]');
          await badge.focus();
          await badge.press(key);
          await expect(page.locator('[data-seg="1"]')).toBeFocused();
          await expect(page.locator('[data-seg="1"]')).toHaveAttribute(
            "aria-current",
            "step",
          );
          await expect(page.locator('[data-mode="step"]')).toHaveAttribute(
            "aria-pressed",
            "true",
          );
        }
      });
