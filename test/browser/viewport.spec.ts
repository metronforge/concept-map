import { expect, test, type Page } from "@playwright/test";
import {
  ResolvedMapSchema,
  SourceMapSchema,
  type ResolvedMap,
} from "../../src/schema";
import { renderFigure } from "../../src/render/figure";
import { layout } from "../../src/layout/index";
import { dagreEngine } from "../../src/layout/dagre";
import { elkEngine } from "../../src/layout/elk";
import fixture from "../fixtures/map.json" with { type: "json" };

// Catch a lost origin in SSR, applyGeometry, fitting or narrow refinement.
// Compare real rendered boxes with the SVG viewport, independently of check().
async function sample(page: Page) {
  return page.locator(".map svg").evaluate(async (element) => {
    await document.fonts.ready;
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
    const svg = element as SVGSVGElement;
    const bounds = svg.getBoundingClientRect();
    // Callout markers show only while their prose number is active; show them
    // so their geometry is measured, and restore the state afterwards.
    const callouts = [...svg.querySelectorAll(".callout")].filter(
      (callout) => !callout.hasAttribute("data-callout-active"),
    );
    for (const callout of callouts)
      callout.setAttribute("data-callout-active", "");
    // Elements that are not rendered report an empty rectangle at the page
    // origin; that is not a clipped object.
    const shapes = [
      ...svg.querySelectorAll<SVGGraphicsElement>(
        ".node rect, .node text, .edge path, .etext, .badge circle, .badge text, .callout circle, .callout text, .frame rect, .frame text, .lane rect, .lane text",
      ),
    ].filter((shape) => shape.getClientRects().length > 0);
    // Geometry without the stroke, as check() judges it: browsers disagree on
    // whether an element's client rectangle includes its stroke.
    const screenBox = (shape: SVGGraphicsElement) => {
      const { x, y, width, height } = shape.getBBox();
      const matrix = shape.getScreenCTM()!;
      const points = [
        [x, y],
        [x + width, y],
        [x, y + height],
        [x + width, y + height],
      ].map(([px, py]) => new DOMPoint(px, py).matrixTransform(matrix));
      const xs = points.map((p) => p.x),
        ys = points.map((p) => p.y);
      return {
        left: Math.min(...xs),
        top: Math.min(...ys),
        right: Math.max(...xs),
        bottom: Math.max(...ys),
      };
    };
    const result = {
      clipped: shapes.flatMap((shape) => {
        const box = screenBox(shape);
        return box.left < bounds.left - 0.5 ||
          box.top < bounds.top - 0.5 ||
          box.right > bounds.right + 0.5 ||
          box.bottom > bounds.bottom + 0.5
          ? [shape.outerHTML]
          : [];
      }),
      count: shapes.length,
      origin: [svg.viewBox.baseVal.x, svg.viewBox.baseVal.y],
      width: svg.getAttribute("width"),
      overflow: document.documentElement.scrollWidth - innerWidth,
      centres: Object.fromEntries(
        [...svg.querySelectorAll(".node")].map((node) => {
          const rect = node.querySelector("rect")!;
          return [
            node.getAttribute("data-node"),
            [
              Number(rect.getAttribute("x")) +
                Number(rect.getAttribute("width")) / 2,
              Number(rect.getAttribute("y")) +
                Number(rect.getAttribute("height")) / 2,
            ],
          ];
        }),
      ),
    };
    for (const callout of callouts)
      callout.removeAttribute("data-callout-active");
    return result;
  });
}

async function exercise(page: Page, map: ResolvedMap) {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" });
  await page.goto("/integration/");
  await page.addStyleTag({ path: "css/concept-map.css" });
  await page.addStyleTag({
    content: "body{margin:0}.map-figure{display:block;margin:0}",
  });
  await page.evaluate((html) => {
    document.body.innerHTML = html;
  }, renderFigure(map));
  const view = map.viewBox.length === 2 ? [0, 0, ...map.viewBox] : map.viewBox;
  const centres = Object.fromEntries(
    Object.entries(map.nodes).map(([id, node]) => {
      const [x, y, w, h] = node.box;
      return [id, [x + w / 2, y + h / 2]];
    }),
  );
  const assertGeometry = async () => {
    const result = await sample(page);
    expect(result.count).toBeGreaterThan(0);
    expect(result.clipped).toEqual([]);
    expect(result.origin).toEqual(view.slice(0, 2));
    expect(Number(result.width)).toBeCloseTo((view[2] * 16) / 10.5, 4);
    expect(result.centres).toEqual(centres);
    expect(result.overflow).toBeLessThanOrEqual(0);
  };
  await assertGeometry(); // SSR before hydration or any client refinement.
  await page.evaluate(async (map) => {
    const { mount } = await import("/assets/integration.js");
    const host = document.createElement("div");
    host.style.containerType = "inline-size";
    document.body.replaceChildren(host);
    window.testPlayer = mount(host, map, { reducedMotion: true });
  }, map);
  for (const width of [1280, 390, 1280]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const mode of ["step", "all"] as const) {
      for (const [scenario, entry] of map.scenarios.entries()) {
        for (let step = 0; step < entry.steps.length; step++) {
          await page.evaluate(
            ({ mode, scenario, step }) => {
              const player = window.testPlayer;
              player.dispatch({ type: "scenario", index: scenario });
              player.dispatch({ type: "mode", mode });
              player.dispatch({ type: "go", step });
            },
            { mode, scenario, step },
          );
          await assertGeometry();
        }
      }
    }
  }
}

for (const [dx, dy] of [
  [-300, -200],
  [300, 200],
  [-300, 200],
  [300, -200],
])
  test(`shifted viewport (${dx}, ${dy}) contains all rendered objects after resize`, async ({
    page,
  }) => {
    const map = ResolvedMapSchema.parse(fixture);
    map.viewBox = [dx, dy, 600, 200];
    for (const node of Object.values(map.nodes)) {
      node.box[0] += dx;
      node.box[1] += dy;
    }
    map.frames.outer.box = [dx, dy, 100, 180];
    // Omit lane x/w to exercise the origin-aware renderer defaults.
    map.lanes.client.y += dy;
    map.edges.ab.path = `M${dx + 35} ${dy + 40} V${dy + 100}`;
    map.edges.ab.label = { text: "go", at: [dx + 90, dy + 70] };
    map.edges.ab.badge = [dx + 35, dy + 70];
    map.scenarios[0].repeatBadges![0].at = [dx + 40, dy + 80];
    await exercise(page, map);
  });

for (const [name, engine] of [
  ["dagre", dagreEngine],
  ["elk", elkEngine],
] as const)
  test(`${name}: negative required pin centres survive rendering and narrow refinement`, async ({
    page,
  }) => {
    const source = SourceMapSchema.parse({
      format: 3,
      id: "negative-pins",
      title: "Negative pins",
      layers: { service: { label: "Service" } },
      nodes: {
        a: { label: "A", layer: "service" },
        b: { label: "B", layer: "service" },
      },
      edges: { ab: { from: "a", to: "b", label: "go" } },
      scenarios: [
        {
          id: "all",
          label: "All",
          steps: [
            { id: "start", title: "Start", text: "Start", show: ["a"] },
            {
              id: "end",
              title: "End",
              text: "End",
              show: ["b"],
              edges: ["ab"],
            },
          ],
        },
      ],
      layout: {
        hints: [
          { kind: "pin", node: "a", at: [-100, -100], strength: "required" },
          { kind: "pin", node: "b", at: [250, 100], strength: "required" },
        ],
      },
    });
    const map = await layout(source, engine);
    for (const [id, expected] of [
      ["a", [-100, -100]],
      ["b", [250, 100]],
    ] as const) {
      const [x, y, w, h] = map.nodes[id].box;
      expect([x + w / 2, y + h / 2]).toEqual(expected);
    }
    await exercise(page, map);
  });
