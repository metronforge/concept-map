import { expect, test, type Page } from "@playwright/test";
import {
  nodeStepAnchors,
  calloutAnchors,
} from "../../src/layout/node-attachments";
import { layout, layoutNarrow } from "../../src/layout/index";
import { dagreEngine } from "../../src/layout/dagre";
import { expectPageSize } from "./helpers/panel-labels";

const source = {
  format: 3,
  id: "visits",
  title: "Visits",
  direction: "right",
  layers: { l: { label: "Layer" } },
  nodes: {
    a: { layer: "l", label: "First location" },
    b: { layer: "l", label: "Second" },
  },
  edges: { go: { from: "a", to: "b", label: "Go" } },
  callouts: { 1: ["a"], 12: ["a"] },
  scenarios: [
    {
      id: "walk",
      label: "Walk",
      display: { nodeBadges: true, edgeBadges: true },
      steps: Array.from({ length: 13 }, (_, i) => ({
        id: "s" + i,
        title: "Step",
        text: "Visit",
        show: ["a", "b"],
        current: i === 0 || i === 11 ? ["a"] : [],
        edges: i === 1 ? ["go"] : [],
      })),
    },
  ],
};

async function show(page: Page) {
  const wide = await layout(source, dagreEngine);
  await page.setViewportSize({ width: 800, height: 800 });
  await page.goto("/integration/");
  await page.addStyleTag({ path: "css/concept-map.css" });
  await page.addStyleTag({
    content:
      "body{margin:0;font-size:16px}.map-ui.map-figure{margin:0;display:block}",
  });
  await page.exposeFunction("narrowVisits", (em: number) =>
    layoutNarrow(source, dagreEngine, em),
  );
  await page.evaluate(
    async ({ wide, source }) => {
      const { ConceptMapElement } = await import("/assets/integration.js");
      const element = new ConceptMapElement();
      element.style.width = "100%";
      element.layout = async () => wide;
      element.narrowLayout = (_, em) => window.narrowVisits(em);
      element.map = source;
      document.body.replaceChildren(element);
      await element.ready;
      element.player.dispatch({ type: "go", step: 11 });
      await document.fonts.ready;
    },
    { wide, source },
  );
}

async function measure(page: Page) {
  return page.locator(".map svg").evaluate((el) => {
    const svg = el as SVGSVGElement;
    const ctx = document.createElement("canvas").getContext("2d")!;
    const markers = [
      ...svg.querySelectorAll<SVGGElement>(".badge,.callout"),
    ].map((group) => {
      if (group.matches(".callout"))
        group.setAttribute("data-callout-active", "");
      const circle = group.querySelector("circle")!;
      const text = group.querySelector("text")!;
      const { width } = circle.getBBox();
      const x = Number(circle.getAttribute("cx")),
        y = Number(circle.getAttribute("cy"));
      const css = getComputedStyle(text);
      // Rasterize at 32x around the circle centre, leaving room for overflow.
      const scale = 32;
      const centre = Math.ceil(width * scale);
      ctx.canvas.width = ctx.canvas.height = 2 * centre;
      ctx.translate(centre, centre);
      ctx.scale(scale, scale);
      ctx.font = `${css.fontStyle} ${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
      ctx.textAlign = "center";
      // Find the alphabetic baseline used by canvas from the SVG baseline shift.
      const copy = text.cloneNode(true) as SVGTextElement;
      copy.style.dominantBaseline = "alphabetic";
      group.append(copy);
      const baseline =
        Number(text.getAttribute("y")) + text.getBBox().y - copy.getBBox().y;
      copy.remove();
      ctx.fillText(
        text.textContent!,
        Number(text.getAttribute("x")) - x,
        baseline - y,
      );
      const pixels = ctx.getImageData(
        0,
        0,
        ctx.canvas.width,
        ctx.canvas.height,
      );
      let ink = 0;
      for (let i = 0; i < pixels.width * pixels.height; i++) {
        if (!pixels.data[4 * i + 3]) continue;
        const dx = (i % pixels.width) + 0.5 - centre;
        const dy = Math.floor(i / pixels.width) + 0.5 - centre;
        ink = Math.max(ink, Math.hypot(dx, dy) / scale);
      }
      return {
        x,
        y,
        r: width / 2,
        ratio: width / parseFloat(css.fontSize),
        ink,
        number: text.textContent,
        callout: group.matches(".callout"),
      };
    });
    const boxes = [
      ...svg.querySelectorAll<SVGGraphicsElement>(".node rect,.etext"),
    ].map((item) => {
      const { x, y, width, height } = item.getBBox();
      return {
        x,
        y,
        width,
        height,
        node: item.closest<SVGGElement>(".node")?.dataset.node,
      };
    });
    return {
      size: Number(svg.getAttribute("font-size") ?? 10.5),
      markers,
      boxes,
      map: document.querySelector("concept-map")!.player.map,
    };
  });
}

async function verifyMarkers(page: Page, narrow: boolean) {
  expect((await expectPageSize(page)).narrow).toBe(narrow);
  await expect(page.locator(".etext")).toBeVisible();
  const { size, markers, boxes, map } = await measure(page);
  if (narrow) expect(size).toBeGreaterThan(10.5);
  else expect(size).toBe(10.5);
  const nodes = { a: map.nodes.a.box };
  const visits = nodeStepAnchors(map, size, nodes);
  const callouts = calloutAnchors(map, size, nodes);
  expect(markers.map((m) => m.number)).toEqual(["2", "1", "12", "1", "12"]);
  expect(markers.slice(1).map((m) => [m.x, m.y])).toEqual(
    [...visits, ...callouts].map((m) => m.at),
  );
  for (const [i, m] of markers.entries()) {
    expect(m.ink).toBeGreaterThan(0);
    expect(m.ink, `digits ${m.number} at size ${size}`).toBeLessThanOrEqual(
      m.r,
    );
    expect(m.ratio).toBeCloseTo(16 / 10.5, 2);
    for (const other of markers.slice(i + 1))
      expect(Math.hypot(m.x - other.x, m.y - other.y)).toBeGreaterThan(
        m.r + other.r,
      );
    for (const b of boxes) {
      // Only node attachments intentionally straddle their owner's top edge.
      if (b.node === "a" && (m.callout || m.number !== "2")) continue;
      const dx = Math.max(b.x - m.x, 0, m.x - b.x - b.width);
      const dy = Math.max(b.y - m.y, 0, m.y - b.y - b.height);
      expect(Math.hypot(dx, dy)).toBeGreaterThan(m.r);
    }
  }
  return markers.map((m) => [m.x, m.y]);
}

test("marker ink, spacing and anchors follow narrow text and return to natural size", async ({
  page,
}) => {
  await show(page);
  const original = await verifyMarkers(page, false);
  const svg = page.locator(".map svg");
  await page.setViewportSize({ width: 356, height: 800 });
  await expect(svg).toHaveAttribute("font-size", /.+/);
  const narrow = await verifyMarkers(page, true);
  await page.locator('[data-role="next"]').click();
  expect(await verifyMarkers(page, true)).toEqual(narrow);
  await page.setViewportSize({ width: 800, height: 800 });
  await expect(svg).not.toHaveAttribute("font-size", /.+/);
  expect(await verifyMarkers(page, false)).toEqual(original);
});
