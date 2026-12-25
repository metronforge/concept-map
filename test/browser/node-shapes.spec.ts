import { test, expect } from "@playwright/test";
import { shapesMap } from "../unit/fixtures/shapes";
import { layout } from "../../src/layout/index";
import { dagreEngine } from "../../src/layout/dagre";
import { elkEngine } from "../../src/layout/elk";
import { renderFigure } from "../../src/index";

for (const [name, engine] of [
  ["dagre", dagreEngine],
  ["elk", elkEngine],
] as const)
  for (const direction of ["right", "down"] as const)
    for (const width of [1280, 375]) {
      test(`seven outlines and their arrow ends: ${name} ${direction} at ${width}px`, async ({
        page,
      }) => {
        const m = shapesMap(direction);
        m.edges.back = { from: "diamond", to: "rounded" };
        m.edges.loop = { from: "circle", to: "circle" };
        const map = await layout(m, engine);
        await page.setViewportSize({ width, height: 960 });
        await page.goto("/integration/");
        await page.addStyleTag({ path: "css/concept-map.css" });
        const result = await page.evaluate(
          async ({ map, html }) => {
            const { mount } = await import("/assets/integration.js");
            document.body.innerHTML = html;
            const read = () => {
              const outlines = Array.from(
                document.querySelectorAll<SVGGeometryElement>(".node .outline"),
              );
              const geometry = outlines.map((o) => [
                o.tagName,
                o.getBBox().x,
                o.getBBox().y,
                o.getBBox().width,
                o.getBBox().height,
                o.getAttribute("points"),
                o.getAttribute("rx"),
              ]);
              const attached = Object.entries(map.edges).flatMap(([id, e]) => {
                const path = document.querySelector<SVGPathElement>(
                  `.edge[data-edge="${id}"] path`,
                )!;
                return [e.from, e.to].map((node, i) => {
                  const o = document.querySelector<SVGGeometryElement>(
                    `[data-node="${node}"] .outline`,
                  )!;
                  const p = path.getPointAtLength(
                    i ? path.getTotalLength() : 0,
                  );
                  // Measure the actual SVG in user units. A one-unit stroke
                  // can be thinner than a device pixel in the fitted drawing.
                  if (o instanceof SVGPolygonElement) {
                    const vertices = Array.from(o.points);
                    return vertices.some((a, k) => {
                      const b = vertices[(k + 1) % vertices.length];
                      const dx = b.x - a.x,
                        dy = b.y - a.y;
                      const t = Math.max(
                        0,
                        Math.min(
                          1,
                          ((p.x - a.x) * dx + (p.y - a.y) * dy) /
                            (dx * dx + dy * dy),
                        ),
                      );
                      return (
                        Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy) <=
                        0.5
                      );
                    });
                  }
                  if (!(o instanceof SVGRectElement)) throw new Error(node);
                  const { x, y, width, height } = o.getBBox();
                  const r = o.rx.baseVal.value;
                  const u = Math.min(p.x - x, x + width - p.x);
                  const v = Math.min(p.y - y, y + height - p.y);
                  const error =
                    u < r && v < r
                      ? Math.hypot(r - u, r - v) - r
                      : Math.min(u, v);
                  return Math.abs(error) <= 0.5;
                });
              });
              const marks = ["initial", "final", "bar"].map((id) => {
                const g = document.querySelector(`[data-node="${id}"]`)!;
                return [
                  g.getAttribute("aria-label"),
                  g.querySelectorAll("text").length,
                ];
              });
              return { geometry, attached, marks };
            };
            const server = read();
            const player = mount(document.body, map, { fit: true });
            await document.fonts.ready;
            await new Promise(requestAnimationFrame);
            const hydrated = read();
            player.destroy();
            document.body.replaceChildren();
            const fresh = mount(document.body, map, { fit: true });
            const live = read();
            fresh.destroy();
            return { server, hydrated, live };
          },
          { map, html: renderFigure(map, { fit: true }) },
        );
        expect(result.server.geometry).toHaveLength(7);
        expect(result.server.marks).toEqual([
          ["initial", 0],
          ["final", 0],
          ["bar", 0],
        ]);
        expect(result.server.attached).toEqual(Array(16).fill(true));
        expect(result.hydrated).toEqual(result.server);
        expect(result.live).toEqual(result.server);
      });
    }
