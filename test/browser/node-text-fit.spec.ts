import { expect, test } from "@playwright/test";
import { ResolvedMapSchema } from "../../src/schema";
import fixture from "../fixtures/map.json";
import type {
  NodeTextMeasurement,
  NodeTextVariant,
} from "../../src/layout/index";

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
      const { mount, check } = await import("/assets/integration.js");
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
      const key = (v: NodeTextVariant) =>
        JSON.stringify([v.node, v.scenario, v.kind]);
      const measured = new Map<string, NodeTextMeasurement>();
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
              const rect = group.querySelector("rect")!.getBoundingClientRect();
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
                const bbox = text.getBBox();
                const css = getComputedStyle(text);
                families.add(css.fontFamily);
                const fontSize = parseFloat(css.fontSize);
                measured.set(key(variant), {
                  box: [bbox.x, bbox.y, bbox.width, bbox.height],
                  fontSize,
                  measurement: "measured",
                  uncertainty: fontSize / 64,
                });
                // Independent oracle: viewport rectangles, rather than the
                // map-unit bounds supplied to check(), normalized by screen em.
                const screen = text.getBoundingClientRect();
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
                    if (Math.abs(previous.sides[i] - sides[i]) > 0.001)
                      throw new Error(
                        "Node text geometry changed on navigation",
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
          measured.set(key(baseVariant), measured.get(key(variant))!);
          expected.set(key(baseVariant), { variant: baseVariant, sides });
        }
      const report = check(map, player.map, {
        measureNodeText(variant: NodeTextVariant) {
          const measurement = measured.get(key(variant));
          if (!measurement)
            throw new Error(`Missing measurement: ${key(variant)}`);
          return measurement;
        },
      });
      player.destroy();
      return {
        actual: report.textFit,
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
