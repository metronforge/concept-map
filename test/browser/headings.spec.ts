import { test, expect } from "@playwright/test";
import { ResolvedMapSchema } from "../../src/schema";
import fixture from "../fixtures/map.json" with { type: "json" };

type BrowserApi = Pick<typeof import("../../src/index"), "renderFigure"> &
  Pick<typeof import("../../src/layout/index"), "check"> &
  Pick<typeof import("../../src/dom/measureLabel"), "domMeasurer">;

for (const direction of ["down", "right"] as const)
  test(`${direction} heading contacts use each heading's overridden font`, async ({
    page,
  }) => {
    const map = ResolvedMapSchema.parse(fixture);
    map.direction = direction;
    map.lanes.client.label = map.frames.outer.label = "jgy heading";
    map.lanes.client.x = 6;
    map.lanes.client.w = 80;
    map.frames.outer.box = [0, 0, 200, 180];
    await page.goto("/integration/");
    const result = await page.evaluate(async (map) => {
      const { renderFigure, check, domMeasurer } = (await import(
        new URL("/assets/integration.js", location.href).href
      )) as BrowserApi;
      const host = document.createElement("div");
      host.innerHTML = renderFigure(map);
      document.body.append(host);
      const lane = host.querySelector<SVGTextElement>(".lane > text")!;
      const frame = host.querySelector<SVGTextElement>(".frame > text")!;
      lane.style.cssText = "font:italic 700 24px monospace;letter-spacing:2px";
      frame.style.cssText = "font:400 8px serif;letter-spacing:0.2px";
      await document.fonts.ready;
      const measure = domMeasurer(host);
      const children = host.querySelectorAll("*").length;
      const laneSize = measure.measure("jgy heading", {
        fontSize: 10.5,
        mono: true,
        heading: "lane:client",
      });
      const frameSize = measure.measure("jgy heading", {
        fontSize: 10,
        mono: true,
        heading: "frame:outer",
      });
      const report = check(map, map, { measureLabel: measure });
      // Check the known font override independently of the adapter's CSS copying.
      const context = document.createElement("canvas").getContext("2d")!;
      context.font = "italic 700 24px monospace";
      context.letterSpacing = "2px";
      const ink = context.measureText("jgy heading");
      const expectedInk = {
        left: -ink.actualBoundingBoxLeft,
        width: ink.actualBoundingBoxLeft + ink.actualBoundingBoxRight,
        ascent: ink.actualBoundingBoxAscent,
        height: ink.actualBoundingBoxAscent + ink.actualBoundingBoxDescent,
      };
      const laneWidth = lane.getComputedTextLength();
      const frameWidth = frame.getComputedTextLength();
      const laneEnd = lane.x.baseVal[0].value + laneWidth;
      const frameStart = frame.x.baseVal[0].value - frameWidth;
      const frameGroup = frame.parentElement!;
      frame.remove();
      const fallbackSize = measure.measure("jgy heading", {
        fontSize: 10,
        mono: true,
        heading: "frame:outer",
      });
      frameGroup.append(frame);
      const remaining = host.querySelectorAll("*").length;
      host.remove();
      return {
        laneSize,
        expectedInk,
        fallbackSize,
        measurements: report.headings.measurements,
        frameSize,
        laneWidth,
        frameWidth,
        laneEnd,
        frameStart,
        clipped: report.headings.clipping.map((c) => c.a),
        children,
        remaining,
      };
    }, map);
    expect(result.measurements).toEqual([
      { id: "heading:lane:client", provenance: "measured" },
      { id: "heading:frame:outer", provenance: "measured" },
    ]);
    expect(result.laneSize.provenance).toBe("measured");
    expect(result.frameSize.provenance).toBe("measured");
    expect(result.fallbackSize.provenance).toBe("estimated");
    expect(result.laneSize.advance).toBeCloseTo(result.laneWidth, 5);
    expect(result.laneSize).toMatchObject(result.expectedInk);
    expect(result.frameSize.advance).toBeCloseTo(result.frameWidth, 5);
    expect(result.laneSize.width).toBeGreaterThan(result.frameSize.width * 2);
    expect(result.laneSize.uncertainty).toBeCloseTo(24 / 64, 5);
    expect(result.frameSize.uncertainty).toBeCloseTo(8 / 64, 5);
    expect(result.laneEnd).toBeGreaterThan(86);
    expect(result.frameStart).toBeGreaterThan(0);
    expect(result.clipped).toContain("heading:lane:client");
    expect(result.clipped).not.toContain("heading:frame:outer");
    expect(result.remaining).toBe(result.children);
  });
