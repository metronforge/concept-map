import { expect, test } from "@playwright/test";
import agent from "../../examples/agent/map.json" with { type: "json" };
import gcd from "../../examples/gcd/map.json" with { type: "json" };

for (const [name, data] of Object.entries({ agent, gcd }))
  test(`untagged ${name} box labels are centred at 375 px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 740 });
    await page.goto("/integration/");
    await page.addStyleTag({ path: "css/concept-map.css" });
    await page.evaluate(async (map) => {
      const { ConceptMapElement } = await import("/assets/integration.js");
      document.body.style.cssText = "margin: 16px; font: 16px sans-serif";
      const el = new ConceptMapElement();
      el.style.cssText = "display: block; width: 343px";
      el.setAttribute("layout", "dagre");
      el.map = map;
      document.body.replaceChildren(el);
      await el.ready;
      await document.fonts.ready;
    }, data);
    const svg = page.locator(".map svg");
    await expect(svg).toHaveAttribute("font-size", /.+/);
    expect(Number(await svg.getAttribute("font-size"))).toBeGreaterThan(10.5);
    const offsets = await svg.evaluate((drawing) => {
      const canvas = document.createElement("canvas").getContext("2d")!;
      return [...drawing.querySelectorAll<SVGGElement>(".node")].flatMap(
        (node) => {
          const box = node.querySelector("rect");
          const label = node.querySelector<SVGTextElement>("text:not(.tag)");
          if (
            !box ||
            !label ||
            node.querySelector(".tag") ||
            node.dataset.kind === "model"
          )
            return [];
          const style = getComputedStyle(label);
          canvas.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
          const cap = canvas.measureText("H").actualBoundingBoxAscent;
          const y = label.y.baseVal[0].value - cap / 2;
          const centre = new DOMPoint(0, y).matrixTransform(
            label.getScreenCTM()!,
          ).y;
          const rect = box.getBoundingClientRect();
          return [
            {
              id: node.dataset.node,
              offset: Math.abs(centre - rect.top - rect.height / 2),
            },
          ];
        },
      );
    });
    expect(offsets.length).toBeGreaterThan(0);
    for (const { id, offset } of offsets)
      expect(offset, id).toBeLessThanOrEqual(1);
  });
