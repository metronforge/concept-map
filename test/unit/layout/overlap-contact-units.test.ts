import { expect } from "vitest";
import { fc, test as property } from "@fast-check/vitest";
import { ResolvedMapSchema } from "../../../src/schema.js";
import { newRoutingDefects } from "../../../src/layout/routing-defects.js";
import fixture from "../../fixtures/map.json" with { type: "json" };

// a = [10, 10, 50, 30]; b moves up so that it overlaps a by `depth` units.
function drawing(depth: number, k: number) {
  const map = ResolvedMapSchema.parse(fixture);
  map.nodes.b.box = [10, 40 - depth, 50, 30];
  for (const n of Object.values(map.nodes))
    n.box = n.box.map((v) => v * k) as typeof n.box;
  map.viewBox = [map.viewBox[0] * k, map.viewBox[1] * k];
  return map;
}

const overlapGap = (depth: number, k: number, textSize: number) =>
  newRoutingDefects(drawing(depth, k), drawing(-40, k), drawing(depth, k), {
    textSize: textSize * k,
  }).find((c) => c.a === "node:a" && c.b === "node:b")?.gap;

property.prop([
  fc.integer({ min: 1, max: 29 }),
  fc.constantFrom(0.5, 1, 2, 4),
  fc.constantFrom(8, 10, 10.5, 16),
])(
  "an overlap contact's gap is in em and does not change with scale",
  (depth, k, textSize) => {
    expect(overlapGap(depth, k, textSize)).toBeCloseTo(-depth / textSize, 9);
  },
);
