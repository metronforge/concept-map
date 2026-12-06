import { expect, test } from "vitest";
import fc from "fast-check";
import { ResolvedMapSchema } from "../../../src/schema.js";
import { occupiedExtents } from "../../../src/layout/occupied-extent.js";
import { nodeTextBounds } from "../../../src/layout/node-text-variants.js";
import { viewportDefects } from "../../../src/layout/stages/viewport-check.js";
import type { Drawn } from "../../../src/layout/stages/drawn.js";
import type { TextMeasurement } from "../../../src/layout/text-measurement.js";
import fixture from "../../fixtures/map.json" with { type: "json" };

const shapes: Drawn = {
  nodes: [],
  edges: [],
  labels: [],
  steps: [],
  nodeSteps: [],
  radius: 8,
};

function drawing(x = 0, y = 0) {
  const map = ResolvedMapSchema.parse(fixture);
  map.viewBox = [x, y, 100, 100];
  map.nodes = { a: { ...map.nodes.a, box: [x + 30, y + 30, 40, 40] } };
  map.callouts = {};
  map.frames = {};
  map.lanes = {};
  for (const scenario of map.scenarios) scenario.display.nodeBadges = false;
  return map;
}

function text(box: TextMeasurement["box"]): TextMeasurement {
  return { box, fontSize: 10, measurement: "measured", uncertainty: 0 };
}

// Missing viewport partition from the occupied-text investigation: each side
// can cross independently. Equality pairs exercise both inside() conjunctions.
test.each([
  [-1, 30, 10, 10],
  [91, 30, 10, 10],
  [30, -1, 10, 10],
  [30, 91, 10, 10],
  [0, 30, 10, 10],
  [90, 30, 10, 10],
  [30, 0, 10, 10],
  [30, 90, 10, 10],
])(
  "checks injected text against viewport edges (%i, %i, %i, %i)",
  (x, y, w, h) => {
    const map = drawing();
    const before = structuredClone(map);
    const box: TextMeasurement["box"] = [x, y, w, h];
    const expected = x < 0 || y < 0 || x + w > 100 || y + h > 100;
    expect(viewportDefects(map, shapes, 10.5, () => [text(box)])).toEqual(
      expected ? ["node-text:a:0"] : [],
    );
    expect(viewportDefects(map, shapes)).toEqual([]);
    expect(map).toEqual(before);
  },
);

// Missing generated partition: scenario ink may cross translated viewports
// while its attachment rectangle and base text remain entirely inside.
test("checks every supplied scenario variant with an independent corner oracle", () => {
  fc.assert(
    fc.property(
      fc.integer({ min: -1000, max: 1000 }),
      fc.integer({ min: -1000, max: 1000 }),
      fc.integer({ min: -50, max: 150 }),
      fc.integer({ min: -50, max: 150 }),
      (dx, dy, x, y) => {
        const map = drawing(dx, dy);
        map.scenarios[0].nodeLabels = { a: "wide override" };
        const box: TextMeasurement["box"] = [dx + x, dy + y, 20, 15];
        const measure = nodeTextBounds(map, (variant) =>
          text(
            variant.scenario === map.scenarios[0].id
              ? box
              : [dx + 35, dy + 35, 10, 10],
          ),
        );
        const corners = [
          [x, y],
          [x + 20, y + 15],
        ];
        const outside = corners.some(
          ([cx, cy]) => cx < 0 || cy < 0 || cx > 100 || cy > 100,
        );
        expect(viewportDefects(map, shapes, 10.5, measure)).toEqual(
          outside ? ["node-text:a:1"] : [],
        );
        expect(occupiedExtents(map, 10.5, measure).a.textMeasurement).toBe(
          "measured",
        );
      },
    ),
    { numRuns: 60 },
  );
});
