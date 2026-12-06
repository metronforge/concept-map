import { expect, test } from "@playwright/test";
import { ResolvedMapSchema } from "../../src/schema";
import fixture from "../fixtures/map.json" with { type: "json" };
import type { NodeTextVariant } from "../../src/layout/index";

for (const width of [1280, 390])
  test(`node text report agrees with real font geometry after scenario switches at ${width}px`, async ({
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
    // The integration page does not load the library stylesheet by itself.
    await page.addStyleTag({ path: "css/concept-map.css" });
    const map = ResolvedMapSchema.parse(fixture);
    map.viewBox = [500, 200];
    map.conceptScenario = "base";
    map.nodes.a.box = [10, 10, 20, 8];
    map.nodes.a.tag = "Wide tag WWWWWW";
    map.nodes.b.box = [10, 100, 50, 30];
    const base = map.scenarios[0];
    map.scenarios = [
      { ...structuredClone(base), id: "base" },
      {
        ...structuredClone(base),
        id: "wide",
        nodeLabels: { a: "WWWWWWWW", b: "WWWWWWWWWWWWWWWW" },
      },
      { ...structuredClone(base), id: "empty", nodeLabels: { a: "", b: "" } },
    ];
    const result = await page.evaluate(async (map) => {
      const { mount, checkNodeText, createNodeTextMeasurer } =
        await import("/assets/integration.js");
      const face = new FontFace("NodeFitTest", "url(/node-font.ttf)");
      document.fonts.add(await face.load());
      document.body.replaceChildren();
      const host = document.createElement("div");
      host.style.containerType = "inline-size";
      document.body.append(host);
      const player = mount(host, map, { reducedMotion: true });
      player.root.style.setProperty("--cmap-font-sans", "NodeFitTest");
      player.root.style.setProperty("--cmap-font-mono", "NodeFitTest");
      player.root.style.display = "block";
      player.root.style.margin = "0";
      await document.fonts.ready;
      // Measure the live drawing, without the adapter's cloned nodes or fitting.
      // SVG geometry excludes paint padding: Firefox's viewport rectangles add
      // padding to text and include the node's changing current-step stroke.
      const viewportBox = (element: SVGGraphicsElement, box: number[]) => {
        const matrix = element.getScreenCTM()!;
        const start = new DOMPoint(box[0], box[1]).matrixTransform(matrix);
        const end = new DOMPoint(
          box[0] + box[2],
          box[1] + box[3],
        ).matrixTransform(matrix);
        return { left: start.x, top: start.y, right: end.x, bottom: end.y };
      };
      const key = (v: NodeTextVariant) =>
        JSON.stringify([v.node, v.scenario, v.kind]);
      const expected = new Map<
        string,
        { variant: NodeTextVariant; sides: number[] }
      >();
      const seen: string[] = [];
      const families = new Set<string>();
      // Revisit the base scenario to catch stale text or stale measurements.
      for (const scenario of [0, 1, 2, 0]) {
        player.dispatch({ type: "scenario", index: scenario });
        for (const mode of ["step", "all"] as const) {
          player.dispatch({ type: "mode", mode });
          for (
            let step = 0;
            step < map.scenarios[scenario].steps.length;
            step++
          ) {
            player.dispatch({ type: "go", step });
            for (const group of player.root.querySelectorAll<SVGGElement>(
              ".node",
            )) {
              const shape = group.querySelector("rect")!;
              const rect = viewportBox(shape, [
                shape.x.baseVal.value,
                shape.y.baseVal.value,
                shape.width.baseVal.value,
                shape.height.baseVal.value,
              ]);
              for (const text of group.querySelectorAll<SVGTextElement>(
                "text",
              )) {
                if (!text.textContent) continue;
                const variant: NodeTextVariant = {
                  node: group.dataset.node!,
                  scenario: map.scenarios[scenario].id,
                  kind: text.classList.contains("tag") ? "tag" : "label",
                  text: text.textContent,
                };
                const css = getComputedStyle(text);
                families.add(css.fontFamily);
                const fontSize = parseFloat(css.fontSize);
                // Independently read the visible variant after real navigation,
                // then compare in screen em. Do not refit or clone it here.
                const ink = text.getBBox();
                const screen = viewportBox(text, [
                  ink.x,
                  ink.y,
                  ink.width,
                  ink.height,
                ]);
                const transform = text.getScreenCTM()!;
                const em = fontSize * Math.hypot(transform.a, transform.b);
                const sides = [
                  Math.max(0, (rect.left - screen.left) / em),
                  Math.max(0, (rect.top - screen.top) / em),
                  Math.max(0, (screen.right - rect.right) / em),
                  Math.max(0, (screen.bottom - rect.bottom) / em),
                ];
                const previous = expected.get(key(variant));
                if (previous)
                  for (let i = 0; i < sides.length; i++)
                    // Same live geometry on revisits; allow only floating-point
                    // coordinate conversion, not the report's uncertainty.
                    if (Math.abs(previous.sides[i] - sides[i]) > 0.001)
                      throw new Error(
                        JSON.stringify({
                          message: "Node text geometry changed on navigation",
                          variant: key(variant),
                          step,
                          mode,
                          before: previous.sides,
                          after: sides,
                          fontWeight: css.fontWeight,
                          fontSize: css.fontSize,
                          fontFamily: css.fontFamily,
                          classes: group.classList.value,
                        }),
                      );
                expected.set(key(variant), { variant, sides });
                seen.push(
                  `${variant.scenario}:${variant.node}:${variant.kind}`,
                );
              }
            }
          }
        }
      }
      // The base variant is also drawn by the scenario with no text overrides.
      for (const { variant, sides } of [...expected.values()])
        if (variant.scenario === "base") {
          const baseVariant = { ...variant, scenario: null };
          expected.set(key(baseVariant), { variant: baseVariant, sides });
        }
      const findings = checkNodeText(
        map,
        player.map,
        await createNodeTextMeasurer(player.root, player.map),
      );
      player.destroy();
      return {
        actual: findings,
        expected: [...expected.values()].filter(({ sides }) =>
          sides.some((n) => n > 0.001),
        ),
        seen,
        families: [...families],
        drawingWidth: player.root.querySelector("svg")!.getBoundingClientRect()
          .width,
        fontsLoaded: document.fonts.check('12px "NodeFitTest"'),
      };
    }, map);
    expect(result.fontsLoaded).toBe(true);
    expect(result.families.length).toBeGreaterThan(0);
    for (const family of result.families)
      expect(family).toContain("NodeFitTest");
    expect(result.drawingWidth).toBeGreaterThan(0);
    expect(result.drawingWidth).toBeLessThanOrEqual(width);
    if (width === 390) expect(result.drawingWidth).toBeLessThan(map.viewBox[0]);
    expect(result.seen).toContain("empty:a:tag");
    expect(result.seen).not.toContain("empty:a:label");
    expect(result.seen).not.toContain("empty:b:label");
    expect(result.actual.length).toBe(result.expected.length);
    for (const { variant, sides } of result.expected) {
      const finding = result.actual.find(
        (f) =>
          f.node === variant.node &&
          f.scenario === variant.scenario &&
          f.kind === variant.kind,
      );
      expect(finding).toMatchObject({
        ...variant,
        measurement: "measured",
        uncertainty: 1 / 64,
      });
      const overflow = finding!.overflow;
      for (const [index, side] of ["left", "top", "right", "bottom"].entries())
        expect(overflow[side as keyof typeof overflow]).toBeCloseTo(
          sides[index],
          3,
        );
    }
    expect(result.actual).toContainEqual(
      expect.objectContaining({ node: "b", scenario: "wide", kind: "label" }),
    );
  });
