import { expect, test } from "vitest";
import { ResolvedMapSchema } from "../../../src/schema.js";
import { routingFacts } from "../../../src/layout/route-facts.js";
import { drawingFacts } from "../../../src/layout/drawing-facts.js";
import {
  screenDrawing,
  routingPolicy,
} from "../../../src/layout/screen-drawing.js";
import { inspectorPolicy } from "../../../src/layout/inspect-routes.js";
import { jointPolicy } from "../../../src/layout/joint-safety.js";
import { fontTableMeasurer } from "../../../src/layout/measure.js";
import { pairReport } from "../../../src/layout/stages/hard-check.js";
import { labelsInPanel } from "../../../src/layout/stages/presentation.js";
import fixture from "../../fixtures/map.json" with { type: "json" };

function drawing(y = 70) {
  const map = ResolvedMapSchema.parse(fixture);
  map.scenarios[0].repeatBadges = [];
  map.edges.ab.badge = [35, y];
  return map;
}

const facts = (map: ReturnType<typeof drawing>) => routingFacts(map, map);
const badge = (y: number) => facts(drawing(y));
const badgeId = 'contact["node:a","step:ab"]';

test("a missing pair in any reference gives a new reason", () => {
  const result = screenDrawing(
    badge(45),
    [badge(34), badge(70)],
    routingPolicy,
  );
  expect(result.safe).toBe(false);
  expect(result.reasons).toEqual([{ rule: "new", ids: [badgeId] }]);
});

test("an old pair may get deeper against just one reference", () => {
  const after = badge(34);
  const result = screenDrawing(after, [after, badge(45)], routingPolicy);
  expect(result.reasons).toEqual([{ rule: "deeper", ids: [badgeId] }]);
  expect(screenDrawing(badge(45), [after], routingPolicy).safe).toBe(true);
});

test("the band changes before the rounded gap does", () => {
  const tight = badge(46.951);
  const defect = badge(46.949);
  expect(tight.pairs[0].contact).toMatchObject({ band: "tight", gap: -0.1 });
  expect(defect.pairs[0].contact).toMatchObject({ band: "defect", gap: -0.1 });
  expect(tight.pairs[0].depth).toBeCloseTo(1.049 / 10.5, 12);
  expect(defect.pairs[0].depth).toBeCloseTo(1.051 / 10.5, 12);
  expect(screenDrawing(defect, [tight], routingPolicy).reasons).toEqual([
    { rule: "new", ids: [badgeId] },
  ]);
  expect(screenDrawing(tight, [defect], routingPolicy).safe).toBe(true);
});

test("existing contacts keep the old report precision for depth comparisons", () => {
  const before = badge(45);
  const after = badge(43.948);
  expect(after.pairs[0].depth - before.pairs[0].depth).toBeGreaterThan(0.1);
  expect(screenDrawing(after, [before], routingPolicy).safe).toBe(true);
});

test("only the joint policy rejects extra crossings", () => {
  const map = drawing();
  const before = drawingFacts(map, map, fontTableMeasurer);
  const crossed = drawing();
  crossed.edges.second = {
    from: "a",
    to: "b",
    path: "M60,20 H80 V55 H5 V115 H10",
  };
  const after = drawingFacts(crossed, crossed, fontTableMeasurer);
  expect(after.crossings).toBe(1);
  expect(screenDrawing(after, [before], jointPolicy).reasons).toEqual([
    { rule: "crossings", ids: ["crossings"] },
  ]);
  expect(screenDrawing(after, [before], routingPolicy).safe).toBe(true);
});

test("a required constraint is absolute, even if missed by the reference", () => {
  const map = drawing();
  map.layout = {
    hints: [{ kind: "pin", strength: "required", node: "a", at: [40, 25] }],
  };
  const current = facts(map);
  const result = screenDrawing(current, [current], inspectorPolicy(map));
  expect(result.reasons).toEqual([
    { rule: "constraint", ids: ["constraint:layout.hints[0]: pin (a)"] },
  ]);
  expect(result.conflicts).toEqual(["node:a"]);
  expect(screenDrawing(current, [current], inspectorPolicy(map, [])).safe).toBe(
    true,
  );
});

function label(x: number, uncertainty = 0) {
  const map = drawing();
  map.edges.ab.label = { text: "Go", at: [x, 28] };
  return routingFacts(map, map, {
    measureLabel: () => ({ width: 20, height: 12, uncertainty }),
  });
}

test("a panel label is rejected for sinking deeper into a box", () => {
  const after = label(52);
  const report = pairReport(after.map, after.input, []);
  expect(labelsInPanel(after.map, report)).toBe(true);
  const result = screenDrawing(after, [label(56)], routingPolicy);
  expect(result.safe).toBe(false);
  expect(result.reasons).toEqual([
    { rule: "deeper", ids: ['contact["label:ab","node:a"]'] },
  ]);
  expect(screenDrawing(after, [label(80)], routingPolicy).reasons).toEqual([
    { rule: "new", ids: ['contact["label:ab","node:a"]'] },
  ]);
});

test("both allowances and the tolerance contribute to the depth threshold", () => {
  const policy = { ...routingPolicy, panel: false };
  const compare = (was: number, now: number, tolerance = 0.1) =>
    screenDrawing(label(52, now), [label(56, was)], { ...policy, tolerance })
      .safe;
  expect(compare(1.6, 1.6)).toBe(true);
  expect(compare(1.6, 0)).toBe(false);
  expect(compare(0, 1.6)).toBe(false);
  expect(compare(1.6, 1.6, 0)).toBe(false);
});

test("only two required pins excuse a box overlap", () => {
  const map = drawing();
  map.nodes.c = { label: "C", layer: "client", box: [100, 40, 30, 20] };
  map.nodes.d = { label: "D", layer: "client", box: [140, 40, 30, 20] };
  const before = facts(map);
  map.nodes.d.box[0] = 125;
  map.layout = {
    hints: [
      { kind: "pin", strength: "required", node: "c", at: [115, 50] },
      { kind: "pin", strength: "required", node: "d", at: [140, 50] },
    ],
  };
  const after = facts(map);
  expect(after.pairs[0].depth).toBe(5 / 10.5);
  expect(screenDrawing(after, [before], inspectorPolicy(map)).safe).toBe(true);
  map.layout.hints[1].strength = "preferred";
  const result = screenDrawing(facts(map), [before], inspectorPolicy(map));
  expect(result.conflicts).toEqual(["node:c", "node:d"]);
  expect(result.reasons).toEqual([
    { rule: "new", ids: ['overlap["node:c","node:d"]'] },
  ]);
});

test("conflicts keep distinct repeats, whole edge ids and first occurrence order", () => {
  const map = drawing();
  map.edges["ab:2"] = { from: "a", to: "b", path: "M60,25 H180 V115 H60" };
  const before = facts(map);
  map.scenarios[0].repeatBadges = [
    { edge: "ab:2", step: "end", at: [35, 25] },
    { edge: "ab", step: "end", at: [35, 115] },
  ];
  const result = screenDrawing(facts(map), [before], inspectorPolicy(map));
  expect(result.reasons).toEqual([
    { rule: "new", ids: ['contact["node:a","repeat:0:0:end"]'] },
    { rule: "new", ids: ['contact["node:b","repeat:0:1:end"]'] },
  ]);
  expect(result.conflicts).toEqual(["ab:2", "ab"]);
});
