import { expect, test } from "@playwright/test";
import { ResolvedMapSchema } from "../../src/schema";
import fixture from "../fixtures/map.json" with { type: "json" };

// Missing integration partition: a synthetic SVG cannot prove that the default
// player's font-ready refinement reserves ink from an inactive scenario. Removing
// the node-text input from fitDrawing must leave the original number over ink.
for (const width of [1280, 390])
  test(`default refinement clears real scenario ink at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.route("**/node-font.ttf", (route) =>
      route.fulfill({
        path: "test/fixtures/fonts/DejaVuSans.ttf",
        contentType: "font/ttf",
      }),
    );
    await page.goto("/integration/");
    await page.addStyleTag({ path: "css/concept-map.css" });
    // Set the actual figure's variables before mount and its first refinement.
    await page.addStyleTag({
      content: `.map-ui {
        --cmap-font-sans: NodeRefineTest;
        --cmap-font-mono: NodeRefineTest;
        display: block;
        margin: 0;
      }`,
    });
    const map = ResolvedMapSchema.parse(fixture);
    map.viewBox = [500, 300];
    map.callouts = {};
    map.frames = {};
    map.nodes.a.box = [40, 40, 20, 30];
    map.nodes.b.box = [350, 220, 30, 30];
    map.edges.ab.path = "M50 70 V235 H350";
    map.edges.ab.badge = [90, 55];
    const base = map.scenarios[0];
    base.repeatBadges = [];
    map.scenarios.push({
      ...structuredClone(base),
      id: "wide",
      nodeLabels: { a: "WWWWWWW" },
    });
    const result = await page.evaluate(async (map) => {
      const { mount } = await import("/assets/integration.js");
      const face = new FontFace("NodeRefineTest", "url(/node-font.ttf)");
      document.fonts.add(await face.load());
      await document.fonts.ready;
      document.body.replaceChildren();
      const host = document.createElement("div");
      host.style.containerType = "inline-size";
      document.body.append(host);
      const player = mount(host, map, { reducedMotion: true });
      await document.fonts.ready;
      // Font-ready and ResizeObserver callbacks run before these paint frames.
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
      const reserved = [...player.map.edges.ab.badge!];
      const samples = [];
      // The long variant was inactive when refinement reserved its ink.
      for (const scenario of [1, 0, 1]) {
        player.dispatch({ type: "scenario", index: scenario });
        player.dispatch({ type: "mode", mode: "all" });
        const text = player.root.querySelector<SVGTextElement>(
          '.node[data-node="a"] text',
        )!;
        const circle = player.root.querySelector<SVGCircleElement>(
          "[data-map-badges] .badge circle",
        )!;
        const ink = text.getBBox();
        const x = circle.cx.baseVal.value;
        const y = circle.cy.baseVal.value;
        // Independent SVG-local geometry avoids Firefox viewport paint padding.
        const distance = (cx: number, cy: number) =>
          Math.hypot(
            Math.max(ink.x - cx, 0, cx - ink.x - ink.width),
            Math.max(ink.y - cy, 0, cy - ink.y - ink.height),
          );
        samples.push({
          scenario,
          text: text.textContent,
          family: getComputedStyle(text).fontFamily,
          distance: distance(x, y),
          originalDistance: distance(90, 55),
          radius: circle.r.baseVal.value,
          at: [x, y],
        });
      }
      const svgWidth = player.root
        .querySelector("svg")!
        .getBoundingClientRect().width;
      const geometry = {
        boxes: Object.values(player.map.nodes).map((node) => node.box),
        path: player.map.edges.ab.path,
        viewBox: player.map.viewBox,
      };
      player.destroy();
      return { reserved, samples, svgWidth, geometry };
    }, map);
    expect(result.reserved).not.toEqual([90, 55]);
    expect(result.svgWidth).toBeGreaterThan(0);
    expect(result.svgWidth).toBeLessThanOrEqual(width);
    if (width === 390) expect(result.svgWidth).toBeLessThan(500);
    expect(result.geometry).toEqual({
      boxes: Object.values(map.nodes).map((node) => node.box),
      path: map.edges.ab.path,
      viewBox: map.viewBox,
    });
    for (const sample of result.samples) {
      expect(sample.family).toContain("NodeRefineTest");
      expect(sample.radius).toBeGreaterThan(0);
      // Only float coordinate arithmetic is allowed, not an overlap allowance.
      expect(sample.distance + 0.001).toBeGreaterThanOrEqual(sample.radius);
      expect(sample.at).toEqual(result.reserved);
      if (sample.scenario === 1) {
        expect(sample.text).toBe("WWWWWWW");
        expect(sample.originalDistance).toBeLessThan(sample.radius);
      } else expect(sample.text).toBe("A");
    }
  });
