import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { layout } from "../../src/layout/index";
import { dagreEngine } from "../../src/layout/dagre";
import { renderFigure } from "../../src/render/figure";

for (const width of [1280, 375]) {
  test(`node icons and text keep server positions at ${width}px`, async ({
    page,
  }) => {
    const source = JSON.parse(
      readFileSync("examples/coffee/kinds.json", "utf8"),
    );
    const map = await layout(source, dagreEngine);
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/integration/");
    await page.addStyleTag({ path: "css/concept-map.css" });
    await page.addStyleTag({
      content:
        "body {container-type:inline-size; margin:0} .map-ui {--cmap-kind-customer:#125678;--cmap-layer-process:#39766b}",
    });
    const result = await page.evaluate(
      async ({ map, html }) => {
        const { mount, createNodeTextMeasurer, checkNodeText } =
          await import("/assets/integration.js");
        document.body.innerHTML = html;
        const first = document.querySelector(".kind-icon");
        const read = () =>
          [...document.querySelectorAll<SVGGElement>(".node[data-kind]")].map(
            (g) => {
              const icon = g.querySelector<SVGGElement>("g.kind-icon")!;
              return {
                id: g.dataset.node,
                transform: icon.getAttribute("transform"),
                baselines: [...g.querySelectorAll("text")].map(
                  (t) => t.y.baseVal.getItem(0).value,
                ),
                name: icon.getAttribute("aria-label"),
                stroke: getComputedStyle(icon.querySelector("path")!).stroke,
                text: [...g.querySelectorAll("text")].map(
                  (t) => t.x.baseVal.getItem(0).value,
                ),
              };
            },
          );
        // Hold the outer SVG at the host's dimensions so only unintended
        // changes inside the drawing can affect the comparison.
        const style = document.createElement("style");
        document.head.append(style);
        const rule = "{ width: 100%; height: auto; border: 1px solid }";
        style.textContent = ".map-ui .map > svg " + rule;
        const bounds = () =>
          [...document.querySelectorAll(".node .kind-icon")].map((icon) => {
            const { x, y, width, height } = icon.getBoundingClientRect();
            return [x, y, width, height];
          });
        const original = bounds();
        style.textContent = ".map-ui .map svg " + rule;
        const styled = bounds();
        const before = read();
        const player = mount(document.body, map, { fit: true });
        await document.fonts.ready;
        for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
        const root = document.querySelector<HTMLElement>(".map-ui")!;
        const measure = await createNodeTextMeasurer(root, map);
        const overflow = checkNodeText(map, map, measure);
        const after = read();
        const kept = first === document.querySelector(".kind-icon");
        player.destroy();
        document.body.replaceChildren();
        const fresh = mount(document.body, map, { fit: true });
        const drawn = read();
        fresh.destroy();
        return { original, styled, before, after, kept, drawn, overflow };
      },
      { map, html: renderFigure(map, { fit: true }) },
    );
    expect(result.original).toHaveLength(4);
    for (const [, , w, h] of result.original) {
      expect(w).toBeGreaterThan(0);
      expect(h).toBeGreaterThan(0);
    }
    expect(result.styled).toEqual(result.original);
    expect(result.kept).toBe(true);
    expect(result.before).toHaveLength(4);
    expect(result.after).toEqual(result.before);
    expect(result.drawn).toEqual(result.before);
    expect(result.overflow).toEqual([]);
    for (const { id, ...icon } of result.after) {
      const node = map.nodes[id!];
      const [x, y, , h] = node.box;
      expect(icon).toMatchObject({
        transform: `translate(${x + 10} ${y + h / 2 - 10}) scale(${20 / 24})`,
        baselines: node.tag
          ? [
              y + 17 + Math.max(0, (h - 42) / 2),
              y + 32 + Math.max(0, (h - 42) / 2),
            ]
          : [y + h / 2 + 4.5],
        name: source.kinds[node.kind!].label,
        text: node.tag ? [x + 36, x + 36] : [x + 36],
      });
    }
    expect(result.after.map((i) => i.stroke)).toEqual([
      "rgb(18, 86, 120)",
      "rgb(57, 118, 107)",
      "rgb(57, 118, 107)",
      "rgb(150, 81, 55)",
    ]);
  });
}
