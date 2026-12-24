import { expect, test } from "vitest";
import { ResolvedMapSchema } from "../../../src/schema.js";
import { stripGeometry } from "../../../scripts/comparison/maps.mjs";
import { safeJointSketch } from "../../../src/layout/joint-safety.js";
import fixture from "../../fixtures/map.json" with { type: "json" };

// Missing acceptance partition: a moved box remains inside the viewport while
// its scenario ink crosses the boundary. Existing clipping must remain allowed.
test.each([undefined, 10000, 10])(
  "rejects newly clipped scenario ink at width %s",
  (widthEm) => {
    const before = ResolvedMapSchema.parse(fixture);
    before.viewBox = [300, 300];
    before.frames = {};
    before.lanes = {};
    before.callouts = {};
    before.edges = {};
    before.nodes = { a: { ...before.nodes.a, box: [80, 100, 50, 30] } };
    before.scenarios[0].repeatBadges = [];
    before.scenarios[0].flow = [];
    before.scenarios[0].steps = [before.scenarios[0].steps[0]];
    before.scenarios[0].nodeLabels = { a: "Wide" };
    const source = stripGeometry(before);
    const host = {
      name: "host",
      measure: (text: string, style: { fontSize: number }) => ({
        width: 20,
        height: 10,
        ascent: 8,
        left: text === "Wide" ? -style.fontSize * 2 : 0,
      }),
    };
    const after = structuredClone(before);
    after.nodes.a.box[0] = 10;
    const saved = structuredClone({ before, after });
    const refinement =
      widthEm === undefined ? undefined : { measurer: host, widthEm };
    // Independent SVG left anchor: x + 10 + bearing. The base fits both;
    // the override fits before, but falls left of zero only after moving.
    const size = 12.5 * Math.max(1, widthEm ? 300 / widthEm / 10.5 : 1);
    expect(80 + 10 - 2 * size).toBeGreaterThanOrEqual(0);
    expect(10 + 10 - 2 * size).toBeLessThan(0);
    expect(safeJointSketch(source, before, after, host, refinement)).toBe(
      false,
    );
    expect(safeJointSketch(source, after, after, host, refinement)).toBe(true);
    expect(safeJointSketch(source, after, before, host, refinement)).toBe(true);
    after.nodes.a.box[0] = 2 * size - 10;
    expect(safeJointSketch(source, before, after, host, refinement)).toBe(true);
    after.nodes.a.box[0] = 10;
    delete after.scenarios[0].nodeLabels;
    expect(safeJointSketch(source, before, after, host, refinement)).toBe(true);
    after.scenarios[0].nodeLabels = { a: "Wide" };
    expect({ before, after }).toEqual(saved);
  },
);
