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
              const icon = g.querySelector<SVGSVGElement>(".kind-icon")!;
              return {
                id: g.dataset.node,
                x: icon.x.baseVal.value,
                y: icon.y.baseVal.value,
                width: icon.width.baseVal.value,
                height: icon.height.baseVal.value,
                name: icon.getAttribute("aria-label"),
                stroke: getComputedStyle(icon.querySelector("path")!).stroke,
                text: [...g.querySelectorAll("text")].map(
                  (t) => t.x.baseVal.getItem(0).value,
                ),
              };
            },
          );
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
        return { before, after, kept, drawn, overflow };
      },
      { map, html: renderFigure(map, { fit: true }) },
    );
    expect(result.kept).toBe(true);
    expect(result.before).toHaveLength(4);
    expect(result.after).toEqual(result.before);
    expect(result.drawn).toEqual(result.before);
    expect(result.overflow).toEqual([]);
    for (const { id, ...icon } of result.after) {
      const node = map.nodes[id!];
      const [x, y, , h] = node.box;
      expect(icon).toMatchObject({
        x: x + 10,
        y: y + h / 2 - 10,
        width: 20,
        height: 20,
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
