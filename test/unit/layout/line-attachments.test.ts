import fc from "fast-check";
import { expect, test } from "vitest";
import { drawingFacts } from "@src/layout/drawing-facts.js";
import { check } from "@src/layout/index.js";
import { jointPolicy } from "@src/layout/joint-safety.js";
import { routingPolicy, screenDrawing } from "@src/layout/screen-drawing.js";
import type { Vec } from "@src/layout/stages/plane.js";
import { drawing } from "./same-rank-fixture.js";

const host = { name: "test", measure: () => ({ width: 8, height: 10 }) };

function example(path: string) {
  const map = drawing();
  map.nodes.a.box = [10, 80, 50, 30];
  map.nodes.b.box = [210, 80, 50, 30];
  map.nodes.c = { label: "C", layer: "service", box: [100, 100, 70, 40] };
  map.edges.ab = { from: "a", to: "b", path };
  map.callouts = { "1": ["c", "b"] };
  const s = map.scenarios[0];
  s.display.nodeBadges = true;
  s.steps[0].current = ["c"];
  s.steps.push({ ...s.steps[0], id: "again" });
  return map;
}

function facts(path: string) {
  const map = example(path);
  return drawingFacts(map, map, host);
}

// The altitude of the triangle gives the distance unless the nearest point
// is an endpoint. Use squared side lengths to distinguish the obtuse angles.
function gap([ax, ay]: Vec, [bx, by]: Vec) {
  const a = ax * ax + ay * ay;
  const b = bx * bx + by * by;
  const base = (ax - bx) ** 2 + (ay - by) ** 2;
  const distance =
    a >= b + base || b >= a + base
      ? Math.sqrt(Math.min(a, b))
      : Math.abs(ax * by - ay * bx) / Math.sqrt(base);
  return distance - 8;
}

// A segment can enter the square enclosing the circle and miss the number.
// Each visit has its own centre, including the second number on the same box.
test.each([
  ["node-step:0:show", 168, 102],
  ["node-step:0:again", 148, 102],
  ["callout:1", 104, 104],
] as const)("measures finite segments against the circle of %s", (id, x, y) => {
  const offset = fc.integer({ min: -16, max: 16 });
  const point = fc.tuple(offset, offset);
  fc.assert(
    fc.property(point, point, (a, b) => {
      fc.pre(a[0] !== b[0] || a[1] !== b[1]);
      const path = `M${x + a[0]} ${y + a[1]} L${x + b[0]} ${y + b[1]}`;
      const found = facts(path).lineAttachments.filter(
        (p) => p.contact.a === id,
      );
      const expected = gap(a, b) / 10.5;
      expect(found).toHaveLength(expected < 0.25 ? 1 : 0);
      if (!found.length) return;
      expect(found[0].contact.b).toBe("line:ab");
      expect(found[0].contact.band).toBe(expected < -0.1 ? "defect" : "tight");
      expect(found[0].depth).toBeCloseTo(-expected, 12);
    }),
    { seed: 270, numRuns: 80 },
  );
});

test("a line over the row and marker stays diagnostic and out of check()", () => {
  const map = example("M60 98 H210");
  const after = drawingFacts(map, map, host);
  const before = facts("M60 85 H210");
  expect(before.lineAttachments).toEqual([]);
  expect(after.lineAttachments.map((p) => p.id).sort()).toEqual([
    'contact["callout:1","line:ab"]',
    'contact["line:ab","node-step:0:again"]',
    'contact["line:ab","node-step:0:show"]',
  ]);
  for (const policy of [routingPolicy, jointPolicy])
    expect(screenDrawing(after, [before], policy).safe).toBe(true);
  const report = check(map, map);
  expect(report.lines).toEqual({
    boxes: [{ a: "node:c", b: "line:ab", band: "tight", gap: 0.19 }],
    shared: [],
  });
  expect(report.hard).toBe(0);
  map.callouts = {};
  map.scenarios[0].display.nodeBadges = false;
  expect(check(map, map)).toEqual(report);
});

test("a line can pass both ends' attachments and an arrow's repeat badge", () => {
  const map = example("M60 82 H210");
  map.edges.other = { from: "a", to: "b", path: "M60 86 H210" };
  map.callouts = { "1": ["a"], "2": ["b"] };
  const s = map.scenarios[0];
  s.steps[0].current = ["a"];
  s.steps[1].current = ["b"];
  s.steps.push({ ...s.steps[0], id: "pass", edges: ["other"] });
  s.repeatBadges = [{ edge: "other", step: "pass", at: [150, 82] }];
  expect(drawingFacts(map, map, host).lineAttachments).toEqual([]);
});

test("keeps the closest approach over all segments and skips the gaps between subpaths", () => {
  const result = facts("M60 95 H112 V104 H100 M190 102 H210");
  expect(result.lineAttachments).toHaveLength(1);
  expect(result.lineAttachments[0].contact.a).toBe("callout:1");
  expect(result.lineAttachments[0].depth).toBeCloseTo(8 / 10.5, 12);
});

test("a curve tangent to a number retains its chord error bound", () => {
  // At t = 1/2 the curve reaches (168, 94), eight units above the centre.
  const result = facts("M148 74 Q168 114 188 74");
  const [{ error }] = result.input.shapes.edges;
  expect(error).toBeGreaterThan(0);
  expect(result.lineAttachments).toHaveLength(1);
  expect(result.lineAttachments[0].depth).toBeCloseTo(error / 10.5, 12);
});

test("keeps visits distinct across scenarios and skips hidden numbers", () => {
  const map = example("M168 90 V94");
  const scenario = map.scenarios[0];
  map.scenarios.push({ ...structuredClone(scenario), id: "next" });
  const visits = () => drawingFacts(map, map, host).lineAttachments;
  expect(visits().map((p) => p.contact.a)).toEqual([
    "node-step:0:show",
    "node-step:1:show",
  ]);
  scenario.display.nodeBadges = false;
  // The segment ends exactly on the bare radius, even with the painted stroke.
  expect(visits().map((p) => p.contact)).toEqual([
    { a: "node-step:1:show", b: "line:ab", band: "tight", gap: 0 },
  ]);
});
