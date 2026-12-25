import { expect, test } from "vitest";
import { ResolvedMapSchema } from "../../../src/schema.js";
import { stripGeometry } from "../../../scripts/comparison/maps.mjs";
import { safeJointSketch } from "../../../src/layout/joint-safety.js";
import { refine, refineLayout } from "../../../src/layout/stages/refine.js";
import type { NodeTextMeasurer } from "../../../src/layout/occupied-extent.js";
import fixture from "../../fixtures/map.json" with { type: "json" };

// Missing partition: the safety simulation must use the same occupied ink as
// actual refinement. Omitting it repairs a shifted label in the simulation only.
test("rejects a contact exposed by refinement with scenario ink", () => {
  const before = ResolvedMapSchema.parse(fixture);
  before.frames = {};
  before.callouts = {};
  before.scenarios[0].repeatBadges = [];
  before.scenarios[0].nodeLabels = { a: "Wide" };
  before.nodes.a.box = [10, 90, 50, 30];
  before.nodes.b.box = [10, 150, 50, 30];
  before.edges.ab.path = "M35 120 V150";
  before.edges.ab.badge = [35, 135];
  before.edges.ab.label = { text: "Go", at: [90, 180] };
  const source = stripGeometry(before);
  const after = structuredClone(before);
  after.edges.ab.label!.at = [90, 120];
  after.measurement = {
    name: "previous font",
    labels: { ab: { width: 20, height: 10, ascent: 8, left: 150 } },
  };
  const host = {
    name: "host",
    measure: (text: string) =>
      text === "Wide"
        ? { width: 250, height: 500, ascent: 200, left: -30 }
        : { width: 20, height: 10, ascent: 8 },
  };
  const saved = structuredClone({ source, before, after });
  // Independent positioned ink: SVG anchor (20, 109.5), bearing -30,
  // ascent 200. Base labels fit inside their boxes and add no occupied area.
  const ink: NodeTextMeasurer = (id) =>
    id === "a"
      ? [{ box: [-10, -90.5, 250, 500], measurement: "estimated" }]
      : [];
  // No clear place exists in the viewport. Display refinement keeps the
  // measured centre at 90 + 150 + 10, while layout still tries partial repair.
  const display = refine(after, host, ink);
  expect(display.edges.ab.label!.at).toEqual([240, 120]);
  expect(refine(display, host, ink)).toEqual(display);
  const actual = refineLayout(after, host, ink);
  const [x, baseline] = actual.edges.ab.label!.at;
  // Intersect the final 20 by 10 ink rectangle with node a directly.
  expect(Math.min(x + 20, 60) - Math.max(x, 10)).toBeCloseTo(10);
  expect(Math.min(baseline + 2, 120) - Math.max(baseline - 8, 90)).toBeCloseTo(
    8,
  );
  expect(safeJointSketch(source, before, after, host)).toBe(true);
  const refinement = { measurer: host, widthEm: 39 };
  expect(safeJointSketch(source, before, after, host, refinement)).toBe(false);
  expect(safeJointSketch(source, after, after, host, refinement)).toBe(true);
  expect(safeJointSketch(source, after, before, host, refinement)).toBe(true);
  expect({ source, before, after }).toEqual(saved);
  // Removing only the scenario ink makes the same shifted label repairable.
  delete before.scenarios[0].nodeLabels;
  delete after.scenarios[0].nodeLabels;
  expect(safeJointSketch(source, before, after, host, refinement)).toBe(true);
});
