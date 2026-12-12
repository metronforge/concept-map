import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { ResolvedMapSchema } from "../../src/schema";

// Arc flags may be written without separators ("0110" is the flags 0 and 1
// followed by 10). Playback must read such a path as the checker does.
test("a flow along a compact arc plays to its end", async ({ page }) => {
  const map = ResolvedMapSchema.parse(
    JSON.parse(readFileSync("test/fixtures/map.json", "utf8")),
  );
  map.edges.ab.path = "M35 40A40 40 0 0135 100";
  await page.goto("/integration/");
  const result = await page.evaluate(async (map) => {
    const { renderFigure, SvgDom, WebAnimator, planFlow, derive } =
      await import("/assets/integration.js");
    document.body.innerHTML = renderFigure(map);
    const svg = new SvgDom(document.querySelector(".map svg")!);
    svg.applyFrame(derive(map, { scenario: 0, step: 1, mode: "all" }));
    const animator = new WebAnimator(svg.tokens, map.edges);
    // Planning reads the arrow's ends; it threw on compact arcs before.
    const plan = planFlow(map, 0, { length: () => 60 });
    plan.segments.forEach((segment) => {
      segment.duration = 1;
    });
    const events: string[] = [];
    await new Promise<void>((done) => {
      animator.play(plan, {
        onHop: (i) => events.push(`hop:${i}`),
        onDone: () => {
          events.push("done");
          done();
        },
      });
      setTimeout(done, 5000);
    });
    return { segments: plan.segments.length, events };
  }, map);
  expect(result.segments).toBeGreaterThan(0);
  expect(result.events.at(-1)).toBe("done");
});
