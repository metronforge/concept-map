import { expect, test } from "@playwright/test";
import { renderFigure } from "../../src/render/figure";
import { crossing } from "../unit/fixtures/crossing";

// Only the browser can check SVG identity and dispatch real attribute changes.
test("the element keeps the server SVG and redraws when line-jumps changes", async ({
  page,
}) => {
  const map = crossing();
  await page.goto("/integration/");
  const result = await page.evaluate(
    async (markup) => {
      const { ConceptMapElement } = await import("/assets/integration.js");
      const element = new ConceptMapElement();
      element.setAttribute("line-jumps", "off");
      element.innerHTML = markup;
      const svg = element.querySelector("svg");
      document.body.append(element);
      await element.ready;
      const kept = element.querySelector("svg") === svg;
      const path = () =>
        element.querySelector('[data-edge="ab"] path')!.getAttribute("d");
      const paths = [path()];
      for (const value of ["", "off", null]) {
        if (value === null) element.removeAttribute("line-jumps");
        else element.setAttribute("line-jumps", value);
        await element.ready;
        paths.push(path());
      }
      return { kept, paths };
    },
    renderFigure(map, { lineJumps: false }),
  );
  const straight = map.edges.ab.path;
  const jump = "M110 20 H126 A4 4 0 0 1 134 20 H150";
  expect(result.kept).toBe(true);
  expect(result.paths).toEqual([straight, jump, straight, jump]);
});
