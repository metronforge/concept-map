import { expect, test } from "vitest";
import fc from "fast-check";
import { ResolvedMapSchema } from "../../../src/schema";
import { check, describeDefects } from "../../../src/layout/stages/report";
import { checkHard } from "../../../src/layout/stages/hard-check";
import fixture from "../../fixtures/map.json" with { type: "json" };

const kinds = [
  "node:a",
  "line:ab",
  "label:ab",
  "step:ab",
  "repeat:0:end",
  "frame:outer",
  "lane:client",
];
const points = [
  [-1, 90],
  [90, -1],
  [201, 90],
  [90, 201],
];

test.each(kinds)("checks all four viewport edges for %s", (kind) => {
  for (const [x, y] of points) {
    const map = ResolvedMapSchema.parse(fixture);
    if (kind === "node:a") map.nodes.a.box = [x, y, 1, 1];
    if (kind === "line:ab") map.edges.ab.path = `M35 40 L${x} ${y} L35 100`;
    if (kind === "label:ab")
      map.edges.ab.label = { text: "outside", at: [x, y] };
    if (kind === "step:ab") map.edges.ab.badge = [x, y];
    if (kind === "repeat:0:end") map.scenarios[0].repeatBadges![0].at = [x, y];
    if (kind === "frame:outer") map.frames.outer.box = [x, y, 1, 1];
    if (kind === "lane:client")
      Object.assign(map.lanes.client, { x, y, w: 1, h: 1 });
    const report = check(map, map);
    expect(report.viewport).toContain(kind);
    expect(checkHard(map, map).viewport).toEqual(report.viewport);
    expect(describeDefects(report)).toContain(`outside viewport: ${kind}`);
    expect(report.hard).toBeGreaterThanOrEqual(report.viewport.length);
  }
});

test("accepts exact boundaries and uses the explicit origin on every edge", () => {
  const map = ResolvedMapSchema.parse(fixture);
  map.lanes = {};
  map.frames = {};
  map.callouts = {};
  map.scenarios[0].repeatBadges = [];
  delete map.edges.ab.badge;
  map.viewBox = [-100, -200, 400, 500];
  for (const box of [
    [-100, 0, 10, 10],
    [0, -200, 10, 10],
    [290, 0, 10, 10],
    [0, 290, 10, 10],
  ]) {
    map.nodes.a.box = box as [number, number, number, number];
    expect(check(map, map).viewport).toEqual([]);
  }
});

test.each([
  [0, 90, true],
  [90, 0, true],
  [189, 90, true],
  [90, 189, true],
  [4, 90, false],
  [90, 4, false],
  [188, 90, false],
  [90, 188, false],
] as const)("checks callout circles at (%s, %s)", (x, y, clipped) => {
  for (const [ox, oy] of [
    [0, 0],
    [-100, -200],
  ]) {
    const map = ResolvedMapSchema.parse(fixture);
    map.viewBox = [ox, oy, 200, 200];
    // The 1x1 node fits. Its callout has centre (x+4,y+4), radius 8.
    map.nodes.a.box = [ox + x, oy + y, 1, 1];
    expect(check(map, map).viewport.includes("callout:1")).toBe(clipped);
    expect(checkHard(map, map).viewport.includes("callout:1")).toBe(clipped);
  }
});

test("checks only the first node of a callout, as rendered", () => {
  const map = ResolvedMapSchema.parse(fixture);
  map.nodes.b.box = [0, 0, 1, 1];
  map.callouts = { "1": ["a", "b"], "2": [] };
  expect(check(map, map).viewport).toEqual([]);
  map.callouts["1"].reverse();
  expect(check(map, map).viewport).toEqual(["callout:1"]);
});

test("checks the full badge radius including node-only steps", () => {
  const map = ResolvedMapSchema.parse(fixture);
  map.scenarios[0].display.nodeBadges = true;
  map.nodes.a.box = [150, 0, 50, 30];
  map.edges.ab.badge = [7, 70];
  const result = check(map, map);
  expect(result.viewport).toContain("step:ab");
  expect(result.viewport).toContain("node-step:0:start");
});

test("independently judges generated boxes against translated viewports", () => {
  fc.assert(
    fc.property(
      fc.integer({ min: -500, max: 500 }),
      fc.integer({ min: -500, max: 500 }),
      fc.integer({ min: 1, max: 200 }),
      fc.integer({ min: 1, max: 200 }),
      (x, y, w, h) => {
        const map = ResolvedMapSchema.parse(fixture);
        map.viewBox = [-50, -60, 200, 220];
        map.nodes.a.box = [x, y, w, h];
        const inside = x >= -50 && y >= -60 && x + w <= 150 && y + h <= 160;
        expect(check(map, map).viewport.includes("node:a")).toBe(!inside);
      },
    ),
    { numRuns: 100 },
  );
});

test("remeasures label extents and counts each clipped frame once", () => {
  const map = ResolvedMapSchema.parse(fixture);
  const before = check(map, map);
  map.frames.outer.box = [-1, -1, 202, 202];
  const after = check(map, map);
  expect(after.viewport).toEqual(["frame:outer"]);
  expect(after.hard).toBe(before.hard + 1);
  map.edges.ab.label = { text: "go", at: [190, 170] };
  map.measurement = {
    name: "untrusted",
    labels: { ab: { width: 0, height: 0 } },
  };
  expect(
    check(map, map, { measureLabel: () => ({ width: 10, height: 12 }) })
      .viewport,
  ).not.toContain("label:ab");
  expect(
    check(map, map, { measureLabel: () => ({ width: 11, height: 12 }) })
      .viewport,
  ).toContain("label:ab");
});

// #264 missing partition: the occupied node extent must be remeasured when
// displayed text grows, without moving the hand-drawn attachment rectangle.
test("checks attached node numbers at the requested displayed text size", () => {
  const map = ResolvedMapSchema.parse(fixture);
  map.callouts = {};
  map.scenarios[0].display.nodeBadges = true;
  map.nodes.a.box = [10, 10, 180, 30];
  const before = structuredClone(map);
  expect(check(map, map, { textSize: 10.5 }).viewport).not.toContain(
    "node-step:0:start",
  );
  expect(check(map, map, { textSize: 21 }).viewport).toContain(
    "node-step:0:start",
  );
  expect(map).toEqual(before);
});
