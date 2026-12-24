import { test, expect } from "@playwright/test";
import { SourceMapSchema } from "../../src/schema";
import { check, layout, layoutNarrow } from "../../src/layout/index";
import { dagreEngine } from "../../src/layout/dagre";
import { elkEngine } from "../../src/layout/elk";

const source = SourceMapSchema.parse({
  format: 3,
  id: "crowded-arrows",
  title: "Crowded arrow labels",
  direction: "right",
  layers: { service: { label: "Service" } },
  nodes: Object.fromEntries(
    ["a", "b", "c", "d"].map((id) => [
      id,
      { label: id.toUpperCase(), layer: "service" },
    ]),
  ),
  edges: Object.fromEntries(
    ["a", "b", "c"].map((id, i) => [
      id,
      {
        from: id,
        to: ["b", "c", "d"][i],
        label: "A deliberately long arrow label",
      },
    ]),
  ),
  scenarios: [
    {
      id: "all",
      label: "All",
      steps: [
        {
          id: "all",
          title: "All",
          text: "Show every arrow",
          show: ["a", "b", "c", "d"],
          edges: ["a", "b", "c"],
        },
      ],
    },
  ],
});

for (const engine of ["dagre", "elk"] as const)
  test(`${engine}: the element lazily requests a narrow layout from its selected engine`, async ({
    page,
  }) => {
    const adapter = engine === "dagre" ? dagreEngine : elkEngine;
    const original = await layout(source, adapter);
    // The drawing gets just over half the page. ELK needs about 1896 px.
    await page.setViewportSize({ width: 4000, height: 1000 });
    await page.emulateMedia({
      reducedMotion: "reduce",
      colorScheme: "light",
    });
    await page.goto("/integration/");
    await page.addStyleTag({ path: "css/concept-map.css" });
    // Reproduce crowding with the host's letter spacing, at page-sized text.
    await page.addStyleTag({
      content:
        "@container (max-width: 700px) { .map-ui .etext { letter-spacing: 14px } }",
    });
    await page.evaluate(
      async ({ source, original, engine }) => {
        const { ConceptMapElement, NarrowLayout, mount, check, domMeasurer } =
          await import("/assets/integration.js");
        document.body.replaceChildren();
        const requests: number[] = [];
        const candidates: { width: number; map?: typeof original }[] = [];
        const get = NarrowLayout.prototype.get;
        NarrowLayout.prototype.get = function (width) {
          // Observe completion, since both a pending and a rejected size yield undefined.
          if (!requests.length) {
            const load = this.load.bind(this);
            this.load = async (width: number, signal: AbortSignal) => {
              const map = await load(width, signal);
              candidates.push({ width, map });
              return map;
            };
          }
          requests.push(width);
          return get.call(this, width);
        };
        const el = new ConceptMapElement();
        el.style.width = "100%";
        el.style.containerType = "inline-size";
        el.map = source;
        el.setAttribute("layout", engine);
        document.body.append(el);
        const player = await el.ready;
        const host = document.createElement("div");
        host.style.width = "100%";
        host.style.containerType = "inline-size";
        document.body.append(host);
        const reference = mount(host, original, { reducedMotion: true });
        const settle = async () => {
          await document.fonts.ready;
          for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
        };
        const sample = () => {
          const drawn = structuredClone(player.map);
          const panel =
            getComputedStyle(
              player.root.querySelector("[data-map-edge-labels]"),
            ).visibility === "hidden";
          if (panel)
            for (const edge of Object.values(drawn.edges)) delete edge.label;
          return {
            sameDrawing:
              JSON.stringify(player.map) === JSON.stringify(reference.map),
            presentation: panel ? "panel" : "wide",
            hard: check(source, drawn, {
              textSize: Number(
                player.root
                  .querySelector(".map svg")
                  .getAttribute("font-size") ?? 10.5,
              ),
              measureLabel: domMeasurer(player.root),
            }).hard,
          };
        };
        await settle();
        window.narrowElement = {
          requests,
          candidates,
          sample,
          selectedMap: () => structuredClone(player.map),
          settle,
          wide: sample(),
          initialRequests: requests.length,
        };
      },
      { source, original, engine },
    );
    const svg = page.locator("concept-map .map svg");
    await expect(svg).not.toHaveAttribute("font-size");
    const { drawing, available } = await svg.evaluate((el) => {
      const container = el.parentElement!;
      const css = getComputedStyle(container);
      return {
        drawing: el.getBoundingClientRect().width,
        available:
          container.clientWidth -
          parseFloat(css.paddingLeft) -
          parseFloat(css.paddingRight),
      };
    });
    expect(drawing).toBeGreaterThan(0);
    expect(drawing).toBeLessThanOrEqual(available + 1);
    expect(
      await page.evaluate(() => window.narrowElement.initialRequests),
    ).toBe(0);
    expect(await page.evaluate(() => window.narrowElement.wide)).toEqual({
      sameDrawing: true,
      presentation: "wide",
      hard: 0,
    });
    await page.setViewportSize({ width: 390, height: 1000 });
    await page.waitForFunction(
      () => window.narrowElement.candidates.length > 0,
    );
    const result = await page.evaluate(async () => {
      const probe = window.narrowElement;
      await probe.settle();
      return {
        selected: probe.sample(),
        map: probe.selectedMap(),
        requests: probe.requests,
        candidate: probe.candidates.at(-1),
      };
    });
    expect(result.selected).toEqual({
      sameDrawing: false,
      presentation: "panel",
      hard: 0,
    });
    expect(result.map).toEqual(result.candidate.map);
    expect(result.candidate.width).toBeGreaterThan(0);
    const stripped = structuredClone(source);
    for (const edge of Object.values(stripped.edges)) delete edge.label;
    const compact = await layoutNarrow(
      stripped,
      adapter,
      result.candidate.width,
    );
    expect(compact).toBeDefined();
    expect(result.candidate.map.viewBox).toEqual(compact!.viewBox);
    expect(
      await layoutNarrow(source, adapter, result.candidate.width),
    ).toBeUndefined();

    // At 128 px the scaled numbers now have room outside the row of boxes.
    // At 80 px even the panel retry cannot converge.
    for (const width of [128, 80]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.waitForFunction(
        (limit) => window.narrowElement.candidates.at(-1).width < limit,
        width / 16,
      );
      const result = await page.evaluate(async () => {
        const probe = window.narrowElement;
        await probe.settle();
        return {
          selected: probe.sample(),
          map: probe.selectedMap(),
          candidate: probe.candidates.at(-1),
        };
      });
      const em = result.candidate.width;
      const retry = await layoutNarrow(stripped, adapter, em);
      expect(result.selected).toEqual({
        sameDrawing: width === 80,
        presentation: "panel",
        hard: 0,
      });
      if (width === 80) {
        expect(result.candidate.map).toBeUndefined();
        expect(retry).toBeUndefined();
        continue;
      }
      expect(retry).toBeDefined();
      expect(result.map).toEqual(result.candidate.map);
      const textSize = retry!.viewBox.at(-2)! / em;
      expect(check(stripped, retry!, { textSize }).hard).toBe(0);
      expect(result.map.nodes).toEqual(retry!.nodes);
      expect(result.map.viewBox).toEqual(retry!.viewBox);
      for (const [id, edge] of Object.entries(retry!.edges)) {
        expect(result.map.edges[id].path).toEqual(edge.path);
        expect(result.map.edges[id].badge).toEqual(edge.badge);
        expect(result.map.edges[id].label).toEqual(original.edges[id].label);
      }
    }
  });
