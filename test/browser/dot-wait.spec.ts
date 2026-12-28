import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { dagreEngine } from "../../src/layout/dagre";
import { layout } from "../../src/layout/index";
import { SourceMapSchema } from "../../src/schema";

test("the first whole-map pause leaves the Guest label clear", async ({
  page,
}) => {
  const source = SourceMapSchema.parse(
    JSON.parse(readFileSync("examples/coffee/map.json", "utf8")),
  );
  const map = await layout(source, dagreEngine);
  await page.goto("/integration/");
  await page.addStyleTag({ path: "css/concept-map.css" });
  const result = await page.evaluate(async (map) => {
    const { mount } = await import("/assets/integration.js");
    const host = document.createElement("div");
    document.body.replaceChildren(host);
    const player = mount(host, map, { reducedMotion: false });
    await document.fonts.ready;
    player.dispatch({ type: "mode", mode: "all" });
    const dot = player.root.querySelector(".token")!;
    const pause = dot.getAnimations()[0];
    pause.pause();
    pause.currentTime = 200;
    const label = player.root.querySelector('[data-node="guest"] text')!;
    const { left, right, top, bottom } = label.getBoundingClientRect();
    const rect = dot.getBoundingClientRect();
    const x = rect.x + rect.width / 2,
      y = rect.y + rect.height / 2;
    return {
      text: label.textContent,
      visible: right > left && bottom > top && rect.width > 0,
      covered: x >= left && x <= right && y >= top && y <= bottom,
    };
  }, map);
  expect(result).toEqual({ text: "Guest", visible: true, covered: false });
});
