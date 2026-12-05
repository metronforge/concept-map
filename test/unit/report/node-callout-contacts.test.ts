import { expect, test } from "vitest";
import { test as property, fc } from "@fast-check/vitest";
import { check } from "../../../src/layout/index";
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
      gap: -0.952,
    },
  ]);
});

test.each([
  { width: 61, band: "tight", gap: 0.095 },
  { width: 63, band: undefined, gap: undefined },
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
      b: "node-step:0:visit-2",
      band: "defect",
      gap: -1.524,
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
    // The left and right circle centres begin 4 units inside the box span.
    // Every later visit reduces their horizontal separation by 20 units.
    const expected = Array.from({ length: count }, (_, i) => ({
      a: "callout:1",
      b: `node-step:0:visit-${i}`,
      gap: Math.abs(width - 4 - 20 * i) - 16,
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
