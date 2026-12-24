import fc from "fast-check";
import { expect, test } from "vitest";

import { check, fontTableMeasurer, refine } from "../../../src/layout/index";
import { placeBadge } from "../../../src/layout/stages/badge-placement";
import { fixedAnnotations } from "../../../src/layout/stages/fixed-annotations";
import { placeAnnotations } from "../../../src/layout/stages/placement";
import { atWidth } from "../../../src/layout/width";
import { ResolvedMapSchema } from "../../../src/schema";
import fixture from "../../fixtures/map.json" with { type: "json" };

// Placement decided whether to move an annotation by contacts only, so a label
// or number that touched nothing but stuck out of the drawing space stayed put
// and the viewport verdict failed. The drawing space itself never grows here:
// its width sets the text floor at a given width.

const size = { width: 20, height: 12 };
const ink = { name: "ink", measure: () => size };

function drawing(at: [number, number]) {
  const map = ResolvedMapSchema.parse(fixture);
  map.edges.ab.label = { text: "go", at };
  map.edges.ab.badge = [88, 70];
  map.scenarios[0].repeatBadges![0].at = [160, 160];
  map.measurement = { name: "ink", labels: { ab: size } };
  return map;
}

const outside = (map: ReturnType<typeof drawing>) =>
  check(map, map, { measureLabel: ink.measure }).viewport;

// Baselines whose label box crosses the left, right, top and bottom edges.
const edges: [string, [number, number]][] = [
  ["left", [-5, 74]],
  ["right", [190, 74]],
  ["top", [120, 5]],
  ["bottom", [120, 199]],
];

test.each(edges)(
  "a contact-free label crossing the %s edge is not kept",
  (_, at) => {
    const map = drawing(at);
    expect(outside(map)).toEqual(["label:ab"]);
    expect(fixedAnnotations(map, ink).has("label:ab")).toBe(false);
  },
);

test.each(edges)(
  "a contact-free label crossing the %s edge moves inside",
  (_, at) => {
    const map = drawing(at);
    const before = structuredClone(map);
    const result = placeAnnotations(map);
    expect(outside(result)).toEqual([]);
    expect(result.viewBox).toEqual(before.viewBox);
    expect(result.nodes).toEqual(before.nodes);
    expect(result.edges.ab.path).toBe(before.edges.ab.path);
    expect(map).toEqual(before);
  },
);

test("a contact-free number outside the viewport is not kept", () => {
  const map = drawing([100, 74]);
  map.edges.ab.badge = [196, 120];
  expect(outside(map)).toContain("step:ab");
  expect(fixedAnnotations(map, ink).has("step:ab")).toBe(false);
});

test.each([
  [0, 0],
  [-300, -200],
  [300, 200],
])(
  "a badge origin clear of obstacles but outside the viewport moves (%i, %i)",
  (dx, dy) => {
    for (const origin of [
      [dx + 4, dy + 50],
      [dx + 196, dy + 50],
      [dx + 100, dy + 4],
      [dx + 100, dy + 96],
    ] as [number, number][]) {
      const [x, y] = placeBadge(origin, [], [dx, dy, 200, 100]);
      expect(x - dx).toBeGreaterThanOrEqual(8);
      expect(x - dx).toBeLessThanOrEqual(192);
      expect(y - dy).toBeGreaterThanOrEqual(8);
      expect(y - dy).toBeLessThanOrEqual(92);
    }
    // An origin inside and clear still stays where it is.
    expect(placeBadge([dx + 150, dy + 50], [], [dx, dy, 200, 100])).toEqual([
      dx + 150,
      dy + 50,
    ]);
  },
);

test("any small label placed across an edge ends inside the viewport", () => {
  fc.assert(
    fc.property(
      fc.integer({ min: 8, max: 60 }),
      fc.integer({ min: 8, max: 16 }),
      fc.integer({ min: -40, max: 220 }),
      fc.integer({ min: -20, max: 220 }),
      (width, height, x, y) => {
        const label = { width, height };
        const measure = () => label;
        const map = drawing([x, y]);
        map.measurement = { name: "ink", labels: { ab: label } };
        const result = placeAnnotations(map);
        expect(
          check(result, result, { measureLabel: measure }).viewport,
        ).toEqual([]);
      },
    ),
    { numRuns: 120 },
  );
});

test.each([undefined, 39])(
  "refining a hand drawing brings its clipped number inside at width %s",
  (widthEm) => {
    const hand = ResolvedMapSchema.parse(fixture);
    hand.viewBox = [424, 200];
    hand.scenarios[0].repeatBadges = [];
    hand.edges.ab.badge = [420, 70];
    const measurer = atWidth(fontTableMeasurer, hand, widthEm);
    const options = { measureLabel: measurer.measure };
    expect(check(hand, hand, options).viewport).toEqual(["step:ab"]);
    const result = refine(hand, measurer);
    expect(check(hand, result, options).viewport).toEqual([]);
    expect(result.viewBox).toEqual(hand.viewBox);
    expect(result.nodes).toEqual(hand.nodes);
  },
);
