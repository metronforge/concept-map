import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { ResolvedMapSchema } from "../../src/schema";

test("callouts that share a node stay in a row after server render and after new geometry", async ({
  page,
}) => {
  const map = ResolvedMapSchema.parse(
    JSON.parse(readFileSync("test/fixtures/map.json", "utf8")),
  );
  map.callouts = { "1": ["a"], "2": ["a", "b"], "3": ["b"] };
  await page.goto("/integration/");
  const result = await page.evaluate(async (map) => {
    const { renderFigure, SvgDom } = await import("/assets/integration.js");
    document.body.innerHTML = renderFigure(map);
    const element = document.querySelector<SVGSVGElement>(".map svg")!;
    const centres = () =>
      [...element.querySelectorAll(".callout circle")].map((c) => [
        c.getAttribute("cx"),
        c.getAttribute("cy"),
      ]);
    const rendered = centres();
    const next = structuredClone(map);
    next.nodes.a.box = [50, 60, 80, 50];
    next.nodes.b.box = [200, 160, 100, 60];
    new SvgDom(element).applyGeometry(next);
    return { rendered, applied: centres() };
  }, map);
  const [ax, ay] = map.nodes.a.box;
  const [bx, by] = map.nodes.b.box;
  // Independent oracle: 4 units inside the top-left corner, 20 per earlier marker.
  expect(result.rendered).toEqual(
    [
      [ax + 4, ay + 4],
      [ax + 24, ay + 4],
      [bx + 4, by + 4],
    ].map((p) => p.map(String)),
  );
  expect(result.applied).toEqual([
    ["54", "64"],
    ["74", "64"],
    ["204", "164"],
  ]);
});
