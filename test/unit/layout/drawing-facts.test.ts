import { expect, test, vi } from "vitest";
import { ResolvedMapSchema } from "../../../src/schema.js";
import { drawingFacts } from "../../../src/layout/drawing-facts.js";
import {
  screenDrawing,
  routingPolicy,
} from "../../../src/layout/screen-drawing.js";
import { stripGeometry } from "../../../scripts/comparison/maps.mjs";
import {
  jointPolicy,
  safeJointSketch,
} from "../../../src/layout/joint-safety.js";
import fixture from "../../fixtures/map.json" with { type: "json" };

function drawing() {
  const map = ResolvedMapSchema.parse(fixture);
  map.scenarios[0].repeatBadges = [];
  return map;
}

const host = {
  name: "test",
  measure: (text: string) => ({
    width: text === "Long" ? 210 : 12,
    height: 10,
  }),
};
const facts = (map: ReturnType<typeof drawing>) => drawingFacts(map, map, host);

test("one measurement per arrow label and per nonempty node text variant", () => {
  const map = drawing();
  map.nodes.a.tag = "tag";
  map.edges.ab.label = { text: "route", at: [90, 70] };
  const before = facts(map);
  map.scenarios[0].nodeLabels = { a: "Long" };
  const measure = vi.fn(host.measure);
  const after = drawingFacts(map, map, { ...host, measure });
  expect(after.text("a").map((t) => t.id)).toEqual([
    'text["a",null,"label"]',
    'text["a",null,"tag"]',
    'text["a","normal","label"]',
    'text["a","normal","tag"]',
  ]);
  // A tagged node puts its label baseline 17 units below its top.
  expect(after.text("a")[2].box).toEqual([20, 10 + 17 - 50 / 6, 210, 10]);
  expect(after.viewport).toEqual(["node-text:a:2"]);
  expect(screenDrawing(after, [before], jointPolicy).reasons).toEqual([
    { rule: "new", ids: ["node-text:a:2"] },
  ]);
  expect(screenDrawing(after, [before], routingPolicy).safe).toBe(true);
  expect(measure.mock.calls.map(([text]) => text).sort()).toEqual([
    "A",
    "B",
    "B",
    "Long",
    "route",
    "tag",
    "tag",
  ]);
});

test("refinement reuses fixed text metrics within each drawing", () => {
  const map = drawing();
  map.edges.ab.label = { text: "route", at: [90, 70] };
  const source = stripGeometry(map);
  const measure = vi.fn(host.measure);
  const refinement = { measurer: { ...host, measure }, widthEm: 39 };
  expect(
    safeJointSketch(source, map, structuredClone(map), host, refinement),
  ).toBe(true);
  // Each drawing has one arrow label and two variants of each node.
  expect(measure).toHaveBeenCalledTimes(10);
  expect(measure.mock.calls.filter(([text]) => text === "route")).toHaveLength(
    2,
  );
});

test("detached ends retain the raw distance even though routing only checks identity", () => {
  const map = drawing();
  const attached = facts(map);
  map.edges.ab.path = "M35,46.12345 V100";
  const before = facts(map);
  map.edges.ab.path = "M35,70 V100";
  const after = facts(map);
  expect(before.pairs[0].depth).toBeCloseTo(6.12345 / 10.5, 12);
  expect(after.pairs[0].depth).toBeCloseTo(30 / 10.5, 12);
  expect(screenDrawing(after, [before], routingPolicy).safe).toBe(true);
  expect(screenDrawing(after, [attached], routingPolicy).reasons).toEqual([
    { rule: "new", ids: ['route["line:ab","route:detached:from"]'] },
  ]);
});

test("route penetrations keep their unrounded depth and the original contact", () => {
  const map = drawing();
  map.edges.ab.path = "M35,40 V36.12345 H80 V100 H35";
  const pair = facts(map).pairs[0];
  expect(pair.id).toBe('route["line:ab","node:a"]');
  expect(pair.depth).toBeCloseTo(3.87655 / 10.5, 12);
  expect(pair.contact).toEqual({
    a: "node:a",
    b: "line:ab",
    band: "defect",
    gap: -0.369,
  });
});

test("sharing a segment is recorded without enforcing it", () => {
  const map = drawing();
  const before = facts(map);
  map.nodes.c = { label: "C", layer: "client", box: [100, 5, 30, 40] };
  map.nodes.d = { label: "D", layer: "client", box: [100, 110, 30, 40] };
  map.edges.cd = { from: "c", to: "d", path: "M115 45 V50 H35 V90 H115 V110" };
  const after = facts(map);
  expect(after.shared).toEqual([
    { id: 'shared["ab","cd"]', a: "ab", b: "cd", length: 3.81 },
  ]);
  expect(screenDrawing(after, [before], jointPolicy).safe).toBe(true);
});

test("node visit contacts stay diagnostic except against arrow text", () => {
  const map = drawing();
  const before = facts(map);
  map.scenarios[0].display.nodeBadges = true;
  map.nodes.c = { label: "C", layer: "client", box: [61, 5, 5, 5] };
  const visit = facts(map);
  expect(visit.pairs[0].id).toBe('contact["node-step:0:start","node:c"]');
  expect(screenDrawing(visit, [before], routingPolicy).safe).toBe(true);
  map.edges.ab.label = { text: "Go", at: [61, 18] };
  expect(
    screenDrawing(facts(map), [visit], routingPolicy).reasons,
  ).toContainEqual({
    rule: "new",
    ids: ['contact["label:ab","node-step:0:start"]'],
  });
});

function repeat(index: number) {
  const map = drawing();
  map.scenarios[0].nodeLabels = { a: "Long" };
  map.edges.second = { from: "a", to: "b", path: "M60,25 H180 V115 H60" };
  map.scenarios[0].repeatBadges = ["ab", "second"].map((edge, i) => ({
    edge,
    step: "end",
    at: i === index ? [100, 25] : [115, 145],
  }));
  return facts(map);
}

test("two passes on a step have separate ids but the same occupied-text comparison", () => {
  const before = repeat(0);
  const after = repeat(1);
  expect(before.pairs[0].id).toBe('ink["node:a","repeat:0:0:end"]');
  expect(after.pairs[0].id).toBe('ink["node:a","repeat:0:1:end"]');
  expect(screenDrawing(after, [before], jointPolicy).safe).toBe(true);
  expect(screenDrawing(after, [repeat(-1)], jointPolicy).reasons).toEqual([
    { rule: "new", ids: ['ink["node:a","repeat:0:1:end"]'] },
  ]);
});
