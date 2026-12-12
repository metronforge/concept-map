import { expect, test } from "vitest";
import { test as property, fc } from "@fast-check/vitest";
import { check } from "../../../src/layout/index";
import { resolvedFixture } from "../fixtures/map";

function visits(count = 2) {
  const map = resolvedFixture();
  // This fixture isolates node/node and node/box contacts.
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
      when: { scenario: "normal", step: "visit-1" },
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

test("node visit badges report foreign boxes but permit their owning box", () => {
  const map = visits(3);
  // First centre [58,12] lies two units left of the foreign box; radius 8.
  // The other centres [38,12] and [18,12] remain clear of it.
  map.nodes.b.box = [60, 5, 20, 20];
  expect(check(map, map).steps.boxes).toEqual([
    {
      a: "node:b",
      b: "node-step:0:visit-0",
      band: "defect",
      gap: -0.571,
    },
  ]);
  map.scenarios[0].display.nodeBadges = false;
  expect(check(map, map).steps.boxes).toEqual([]);
});

property.prop([
  fc.integer({ min: 1, max: 8 }),
  fc.integer({ min: 1, max: 500 }),
  fc.integer({ min: 1, max: 100 }),
  fc.integer({ min: 1, max: 100 }),
  fc.integer({ min: -10, max: 30 }),
])(
  "foreign box contacts follow independent circle geometry for every visit",
  (count, ownerWidth, width, height, offset) => {
    const map = visits(count);
    delete map.edges.ab.badge;
    map.nodes.a.box = [10, 10, ownerWidth, 30];
    const right = 10 + ownerWidth - 2;
    map.nodes.b.box = [right + offset, 0, width, height];
    // Signed distance to a box via its centre and half-extents, independent
    // of the checker's closest-point calculation and drawn-shape helpers.
    const expected = Array.from({ length: count }, (_, i) => {
      const qx =
        Math.abs(right - 20 * i - (right + offset + width / 2)) - width / 2;
      const qy = Math.abs(12 - height / 2) - height / 2;
      const gap =
        Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) +
        Math.min(Math.max(qx, qy), 0) -
        8;
      return { a: "node:b", b: `node-step:0:visit-${i}`, gap };
    })
      .filter(({ gap }) => gap < 2.625)
      .map(({ a, b, gap }) => ({
        a,
        b,
        band: gap < -1.05 ? "defect" : "tight",
        gap: Math.round((gap / 10.5) * 1000) / 1000,
      }));
    expect(check(map, map).steps.boxes.filter((c) => c.a === "node:b")).toEqual(
      expected,
    );
  },
);

// The exemption requires both node ownership and an equal node id. The
// foreign-node case above flips equality; this case removes node ownership.
test("edge badges still report the box that owns an attached node badge", () => {
  const map = visits(1);
  map.edges.ab.badge = [58, 12];
  expect(check(map, map).steps.boxes).toEqual([
    {
      a: "node:a",
      b: "step:ab",
      band: "defect",
      gap: -0.952,
    },
  ]);
});
