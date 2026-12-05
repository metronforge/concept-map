import { expect, test } from "vitest";
import { test as property, fc } from "@fast-check/vitest";
import { check } from "../../../src/layout/index";
import { resolvedFixture } from "../fixtures/map";

function visits(count = 2) {
  const map = resolvedFixture();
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

test("check reports node badges touching badges on other nodes", () => {
  const map = visits();
  map.scenarios[0].steps[1].current = ["b" as keyof typeof map.nodes];
  map.nodes.b.box = [...map.nodes.a.box];
  expect(check(map, map).steps.steps).toEqual([
    {
      a: "node-step:0:visit-0",
      b: "node-step:0:visit-1",
      band: "defect",
      gap: -1.524,
    },
  ]);
});

test.each([2, 3])(
  "%s visits keep readable rows without reporting their own node attachment",
  (count) => {
    const map = visits(count);
    const report = check(map, map);
    expect(report.steps.steps).toEqual([]);
    expect(report.steps.boxes).toEqual([]);
  },
);

test("node rows from different scenarios cannot collide", () => {
  const map = visits();
  map.scenarios.push(structuredClone(map.scenarios[0]));
  expect(check(map, map).steps.steps).toEqual([]);
});

property.prop([
  fc.integer({ min: -30, max: 30 }),
  fc.integer({ min: -30, max: 30 }),
  fc.integer({ min: 1, max: 500 }),
  fc.integer({ min: 1, max: 500 }),
])(
  "node badge contacts agree with independent circle geometry across box sizes",
  (dx, dy, width, height) => {
    const map = visits();
    map.scenarios[0].steps[1].current = ["b" as keyof typeof map.nodes];
    map.nodes.a.box = [10, 10, width, height];
    map.nodes.b.box = [10 + dx, 10 + dy, width, height];
    const gap = Math.sqrt(dx ** 2 + dy ** 2) - 16;
    const expected =
      gap < 2.625
        ? [
            {
              band: gap < -1.05 ? "defect" : "tight",
              gap: Math.round((gap / 10.5) * 1000) / 1000,
            },
          ]
        : [];
    expect(
      check(map, map).steps.steps.map(({ band, gap }) => ({ band, gap })),
    ).toEqual(expected);
  },
);
