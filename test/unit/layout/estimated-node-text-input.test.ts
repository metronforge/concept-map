import fc from "fast-check";
import { expect, test } from "vitest";
import { ResolvedMapSchema } from "../../../src/schema.js";
import { renderSvg } from "../../../src/render/svg.js";
import { occupiedNodeExtents } from "../../../src/layout/occupied-extent.js";
import { nodeTextBounds } from "../../../src/layout/node-text-variants.js";
import { estimateNodeText } from "../../../src/layout/stages/estimate-node-text.js";
import fixture from "../../fixtures/map.json" with { type: "json" };

// Missing partition: an automatic layout's injected size measurer must reach
// occupied geometry with its ink bearings, ascent and uncertainty preserved.
// The oracle reads anchors from rendered SVG and unions corners independently.
test("adapts supplied font metrics to every variant's occupied ink", () => {
  fc.assert(
    fc.property(
      fc.boolean(),
      fc.integer({ min: -40, max: 40 }),
      fc.integer({ min: 0, max: 40 }),
      fc.integer({ min: 0, max: 12 }),
      fc.integer({ min: -100, max: 100 }),
      (tagged, left, ascent, length, offset) => {
        const map = ResolvedMapSchema.parse(fixture);
        map.callouts = {};
        for (const scenario of map.scenarios)
          scenario.display.nodeBadges = false;
        map.nodes.a.box = [offset, offset, 20, 30];
        map.nodes.a.label = "W";
        map.nodes.a.tag = tagged ? "tag" : undefined;
        map.scenarios[0].nodeLabels = { a: "W".repeat(length) };
        const before = structuredClone(map);
        const svg = renderSvg(map).match(/data-node="a"[^>]*>(.*?)<\/g>/)![1];
        const anchors = [
          ...svg.matchAll(/<text x="([^"]+)" y="([^"]+)" class="([^"]*)">/g),
        ];
        const expected: number[][] = [];
        const bounds = nodeTextBounds(map, (variant) => {
          const tag = variant.kind === "tag";
          const anchor = anchors[tag ? 1 : 0];
          const em = tag ? 10.5 : 12.5;
          expected.push([
            Number(anchor[1]) + left,
            Number(anchor[2]) - ascent,
            variant.text.length * em,
            em * 1.2,
          ]);
          const result = estimateNodeText(map, variant, 10.5, (text, style) => {
            expect(style).toEqual({
              fontSize: em,
              mono: tag,
              letterSpacing: tag ? 0.525 : 0,
            });
            return {
              width: text.length * style.fontSize,
              height: style.fontSize * 1.2,
              left,
              ascent,
              uncertainty: 0.25,
            };
          });
          expect(result.uncertainty).toBe(0.25);
          return result;
        });
        const extent = occupiedNodeExtents(
          map,
          10.5,
          { a: map.nodes.a.box },
          bounds,
        ).a;
        expect(extent.parts.slice(1).map((part) => part.box)).toEqual(expected);
        const all = [map.nodes.a.box, ...expected];
        const x = Math.min(...all.map((box) => box[0]));
        const y = Math.min(...all.map((box) => box[1]));
        expect(extent.box).toEqual([
          x,
          y,
          Math.max(...all.map((box) => box[0] + box[2])) - x,
          Math.max(...all.map((box) => box[1] + box[3])) - y,
        ]);
        expect(extent.textMeasurement).toBe("estimated");
        expect(map).toEqual(before);
      },
    ),
    { seed: 193, numRuns: 60 },
  );
});
