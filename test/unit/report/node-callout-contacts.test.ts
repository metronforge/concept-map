import { expect, test } from "vitest";
import { test as property, fc } from "@fast-check/vitest";
import { check } from "../../../src/layout/index";
import { derive } from "../../../src/model/frame";
import { renderSvg } from "../../../src/render/svg";
import { resolvedFixture } from "../fixtures/map";

function visits(count = 3, width = 50) {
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
  map.callouts = { "1": ["a" as keyof typeof map.nodes] };
  return map;
}

function contacts(map: ReturnType<typeof visits>) {
  return check(map, map).steps.steps.filter((c) => c.a.startsWith("callout:"));
}

test("a third node visit meets the callout at the opposite corner", () => {
  expect(contacts(visits())).toEqual([
    {
      a: "callout:1",
      b: "node-step:0:visit-2",
      band: "defect",
      gap: -1.098,
    },
  ]);
});

test.each([
  { width: 61, band: "tight", gap: -0.083 },
  { width: 63, band: "tight", gap: 0.106 },
  { width: 65, band: undefined, gap: undefined },
])("callout clearance on a $width-unit box", ({ width, band, gap }) => {
  expect(contacts(visits(3, width))).toEqual(
    band ? [{ a: "callout:1", b: "node-step:0:visit-2", band, gap }] : [],
  );
});

test("a hidden node row cannot cover a callout", () => {
  const map = visits();
  map.scenarios[0].display.nodeBadges = false;
  expect(contacts(map)).toEqual([]);
});

test("absent callouts cannot meet node visits", () => {
  const map = visits();
  map.callouts = {};
  expect(contacts(map)).toEqual([]);
});

test("a callout is drawn only at its first target, including foreign nodes", () => {
  const map = visits();
  map.callouts = { "1": ["b", "a"] as (keyof typeof map.nodes)[] };
  expect(contacts(map)).toEqual([]);
  map.nodes.b.box = [16, 10, 50, 30];
  expect(contacts(map)).toEqual([
    {
      a: "callout:1",
      b: "node-step:0:visit-1",
      band: "tight",
      gap: 0.201,
    },
    {
      a: "callout:1",
      b: "node-step:0:visit-2",
      band: "defect",
      gap: -1.254,
    },
  ]);
});

property.prop([
  fc.integer({ min: 1, max: 8 }),
  fc.integer({ min: 10, max: 200 }),
  fc.integer({ min: -100, max: 100 }),
  fc.integer({ min: -100, max: 100 }),
])(
  "callout contacts match independent circle distances across counts and boxes",
  (count, width, x, y) => {
    const map = visits(count, width);
    map.nodes.a.box = [x, y, width, 30];
    // Read the painted circles, independently of the checker's positions.
    const svg = renderSvg(map, {
      frame: derive(map, { scenario: 0, step: count - 1, mode: "all" }),
    });
    const circle = /<circle cx="([^"]+)" cy="([^"]+)" r="([^"]+)">/g;
    const callout = [...svg.split("data-map-callouts>")[1].matchAll(circle)][0];
    const badges = [
      ...svg
        .split("data-map-badges>")[1]
        .split("data-map-token>")[0]
        .matchAll(circle),
    ];
    expect(badges).toHaveLength(count);
    const expected = badges
      .map((badge, i) => ({
        a: "callout:1",
        b: `node-step:0:visit-${i}`,
        gap:
          Math.hypot(
            Number(badge[1]) - Number(callout[1]),
            Number(badge[2]) - Number(callout[2]),
          ) -
          Number(badge[3]) -
          Number(callout[3]),
      }))
      .filter(({ gap }) => gap < 2.625)
      .map(({ a, b, gap }) => ({
        a,
        b,
        band: gap < -1.05 ? "defect" : "tight",
        gap: Math.round((gap / 10.5) * 1000) / 1000,
      }));
    expect(contacts(map)).toEqual(expected);
  },
);

test("the checker reports a defect when the rendered callout overlaps the second visit", () => {
  const map = visits(2, 40);
  map.nodes.a.box = [0, 0, 40, 30];
  // SVG circles at [4,4] and [18,2], both radius 8: sqrt(200) - 16.
  expect(contacts(map)).toEqual([
    {
      a: "callout:1",
      b: "node-step:0:visit-1",
      band: "defect",
      gap: -0.177,
    },
  ]);
});
