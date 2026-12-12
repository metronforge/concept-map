import { expect, test } from "vitest";
import { test as property, fc } from "@fast-check/vitest";
import { check } from "../../../src/layout/index";
import { derive } from "../../../src/model/frame";
import { resolvedFixture } from "../fixtures/map";

function visits(count: number, width: number) {
  const map = resolvedFixture();
  map.nodes.a.box = [10, 10, width, 30];
  const scenario = map.scenarios[0];
  scenario.display.nodeBadges = true;
  scenario.repeatBadges = [];
  scenario.steps = Array.from({ length: count }, (_, i) => ({
    ...scenario.steps[0],
    id: `visit-${i}` as (typeof scenario.steps)[0]["id"],
    edges: [],
    current: ["a" as keyof typeof map.nodes],
  }));
  return map;
}

function overflow(map: ReturnType<typeof visits>) {
  return check(map, map).steps.boxes.filter((c) => c.a === "node-row-end:a");
}

test.each([
  { width: 50, band: "defect", gap: -1.905 },
  { width: 69, band: "tight", gap: -0.095 },
])(
  "a four-visit row reports overflow on a $width-unit box",
  ({ width, band, gap }) => {
    expect(overflow(visits(4, width))).toEqual([
      { a: "node-row-end:a", b: "node-step:0:visit-3", band, gap },
    ]);
  },
);

test.each([70, 71])(
  "a row ending at or before the corner fits a %s-unit box",
  (width) => {
    expect(overflow(visits(4, width))).toEqual([]);
  },
);

test("hidden node badges do not have row overflow", () => {
  const map = visits(4, 50);
  map.scenarios[0].display.nodeBadges = false;
  expect(overflow(map)).toEqual([]);
});

test("edge steps and steps without a current node do not extend the row", () => {
  const map = visits(4, 50);
  map.scenarios[0].steps[0].edges = ["ab" as keyof typeof map.edges];
  map.scenarios[0].steps[1].current = [];
  expect(overflow(map)).toEqual([]);
});

property.prop([
  fc.integer({ min: 1, max: 8 }),
  fc.integer({ min: 1, max: 200 }),
  fc.integer({ min: -100, max: 100 }),
])(
  "overflow agrees with independent rendered-circle bounds",
  (count, width, x) => {
    const map = visits(count, width);
    map.nodes.a.box[0] = x;
    for (const mode of ["step", "all"] as const) {
      const badges = derive(map, { scenario: 0, step: count - 1, mode }).badges;
      const expected = badges.flatMap((badge, index) => {
        // Intersect each rendered circle's horizontal interval with the
        // half-plane left of the owner's corner. Top-edge attachment is allowed.
        const penetration = x - (badge.x - 8);
        return penetration > 0
          ? [
              {
                a: "node-row-end:a",
                b: `node-step:0:visit-${index}`,
                band: penetration > 1.05 ? "defect" : "tight",
                gap: Math.round((-penetration / 10.5) * 1000) / 1000,
              },
            ]
          : [];
      });
      expect(overflow(map)).toEqual(expected);
    }
  },
);
