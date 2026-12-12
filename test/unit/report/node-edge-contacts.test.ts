import { expect, test } from "vitest";
import { test as property, fc } from "@fast-check/vitest";
import { check } from "../../../src/layout/index";
import { newRoutingDefects } from "../../../src/layout/routing-defects";
import { resolvedFixture } from "../fixtures/map";

function visits(count = 2) {
  const map = resolvedFixture();
  // This fixture isolates scenario-visible node/edge contacts.
  map.callouts = {};
  const scenario = map.scenarios[0];
  scenario.display.nodeBadges = true;
  scenario.repeatBadges = [];
  scenario.steps = Array.from({ length: count }, (_, i) => ({
    ...scenario.steps[0],
    id: `visit-${i}` as (typeof scenario.steps)[0]["id"],
    edges: [],
    current: ["a" as keyof typeof map.nodes],
  }));
  map.edges.ab.badge = [48, 12];
  return map;
}

function visitEdge(map: ReturnType<typeof visits>, scenario = 0) {
  const s = map.scenarios[scenario];
  s.steps.push({
    ...s.steps[0],
    id: "edge" as (typeof s.steps)[0]["id"],
    edges: ["ab" as keyof typeof map.edges],
  });
}

test("node badges contact an edge badge visited in their scenario", () => {
  const map = visits();
  visitEdge(map);
  expect(check(map, map).steps.steps).toEqual([
    {
      a: "node-step:0:visit-0",
      b: "step:ab",
      band: "defect",
      gap: -0.571,
      when: { scenario: "normal", step: "edge" },
    },
    {
      a: "node-step:0:visit-1",
      b: "step:ab",
      band: "defect",
      gap: -0.571,
      when: { scenario: "normal", step: "edge" },
    },
  ]);
});

test.each([false, true])(
  "an unvisited edge has no node badge contacts even with display.edges all: %s",
  (allEdges) => {
    const map = visits();
    map.scenarios[0].display.edges = allEdges ? "all" : "progressive";
    map.scenarios.push(structuredClone(map.scenarios[0]));
    map.scenarios[1].display.nodeBadges = false;
    visitEdge(map, 1);
    expect(check(map, map).steps.steps).toEqual([]);
  },
);

test("whole-map mode shows edge badges even when step mode hides them", () => {
  const map = visits(1);
  map.scenarios[0].display.edgeBadges = false;
  visitEdge(map);
  expect(check(map, map).steps.steps).toHaveLength(1);
});

test("repeat badges contact only node badges from their own scenario", () => {
  const map = visits(1);
  delete map.edges.ab.badge;
  visitEdge(map);
  map.scenarios[0].repeatBadges = [
    { edge: "ab", step: "edge", at: [58, 12] },
  ] as (typeof map.scenarios)[0]["repeatBadges"];
  map.scenarios.push(structuredClone(map.scenarios[0]));
  map.scenarios[1].repeatBadges = [];
  expect(check(map, map).steps.steps).toEqual([
    {
      a: "node-step:0:visit-0",
      b: "repeat:0:edge",
      band: "defect",
      gap: -1.524,
      when: { scenario: "normal", step: "edge" },
    },
  ]);
});

property.prop([
  fc.integer({ min: 1, max: 8 }),
  fc.integer({ min: 1, max: 500 }),
  fc.integer({ min: -30, max: 30 }),
  fc.integer({ min: -30, max: 30 }),
  fc.boolean(),
])(
  "node/edge contacts follow independent circles and visit patterns",
  (count, width, dx, dy, visited) => {
    const map = visits(count);
    map.nodes.a.box = [10, 10, width, 30];
    map.edges.ab.badge = [width + 8 + dx, 12 + dy];
    if (visited) visitEdge(map);
    const expected = Array.from({ length: visited ? count : 0 }, (_, i) => ({
      a: `node-step:0:visit-${i}`,
      b: "step:ab",
      gap: Math.sqrt((dx + 20 * i) ** 2 + dy ** 2) - 16,
    }))
      .filter(({ gap }) => gap < 2.625)
      .map(({ a, b, gap }) => ({
        a,
        b,
        band: gap < -1.05 ? "defect" : "tight",
        gap: Math.round((gap / 10.5) * 1000) / 1000,
        when: { scenario: "normal", step: "edge" },
      }));
    expect(check(map, map).steps.steps).toEqual(expected);
  },
);

test("a repeat badge needs its named step to visit its edge", () => {
  const map = visits(1);
  delete map.edges.ab.badge;
  visitEdge(map);
  map.scenarios[0].repeatBadges = [
    { edge: "ab", step: "visit-0", at: [58, 12] },
  ] as (typeof map.scenarios)[0]["repeatBadges"];
  expect(check(map, map).steps.steps).toEqual([]);
});

test("check reports a visit number under a repeat badge; route comparisons do not weigh it yet", () => {
  const before = visits(1);
  delete before.edges.ab.badge;
  visitEdge(before);
  before.scenarios[0].repeatBadges = [
    { edge: "ab", step: "edge", at: [150, 150] },
  ] as (typeof before.scenarios)[0]["repeatBadges"];
  const after = structuredClone(before);
  after.scenarios[0].repeatBadges![0].at = [58, 12];
  expect(check(after, after).steps.steps).toContainEqual({
    a: "node-step:0:visit-0",
    b: "repeat:0:edge",
    band: "defect",
    gap: -1.524,
    when: { scenario: "normal", step: "edge" },
  });
  // Layout does not yet reserve room for visit numbers at the displayed text
  // size, so it does not choose between drawings on these contacts.
  expect(
    newRoutingDefects(before, before, after).filter(({ a, b }) =>
      [a, b].some((id) => id.startsWith("node-step:")),
    ),
  ).toEqual([]);
});
