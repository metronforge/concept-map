import { expect, it } from "vitest";
import { headingShapes } from "../../../src/layout/stages/headings";
import { ResolvedMapSchema } from "../../../src/schema";
import fixture from "../../fixtures/map.json" with { type: "json" };

it.each([
  [undefined, 66],
  [0, 90],
  [40, 50],
])("anchors frame ink with advance %s", (advance, frameX) => {
  const map = ResolvedMapSchema.parse(fixture);
  map.frames.outer.box = [0, 0, 100, 180];
  const shapes = headingShapes(map, 10.5, () => ({
    width: 24,
    advance,
    height: 12,
    ascent: 9,
    left: -2,
  }));
  // Lane baseline (16,16); frame baseline (92,16).
  expect(shapes.map((s) => s.box)).toEqual([
    [14, 7, 24, 12],
    [frameX, 7, 24, 12],
  ]);
});

it("includes the heading's painted halo around its ink", () => {
  const map = ResolvedMapSchema.parse(fixture);
  map.frames.outer.box = [0, 0, 100, 180];
  const shapes = headingShapes(map, 10.5, () => ({
    width: 24,
    advance: 40,
    height: 12,
    ascent: 9,
    left: -2,
    padding: 3,
  }));
  expect(shapes.map((s) => s.box)).toEqual([
    [11, 4, 30, 18],
    [47, 4, 30, 18],
  ]);
});

it.each([-1, NaN, Infinity])(
  "rejects invalid heading advance %s",
  (advance) => {
    const map = ResolvedMapSchema.parse(fixture);
    expect(() =>
      headingShapes(map, 10.5, () => ({ width: 24, height: 12, advance })),
    ).toThrow("Invalid label measurement");
  },
);
