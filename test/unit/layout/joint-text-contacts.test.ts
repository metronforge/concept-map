import { expect, test } from "vitest";
import { ResolvedMapSchema } from "../../../src/schema.js";
import { stripGeometry } from "../../../scripts/comparison/maps.mjs";
import { safeJointSketch } from "../../../src/layout/joint-safety.js";
import fixture from "../../fixtures/map.json" with { type: "json" };

// Missing partition: raw labels and numbers can hit scenario ink without
// touching the node rectangle. Refinement must not hide that raw contact.
test.each(
  (["label", "number"] as const).flatMap((kind) =>
    [undefined, 10000, 39].map((widthEm) => ({ kind, widthEm })),
  ),
)(
  "rejects a new raw $kind contact with scenario text at width $widthEm",
  ({ kind, widthEm }) => {
    const before = ResolvedMapSchema.parse(fixture);
    before.viewBox = [500, 300];
    before.frames = {};
    before.lanes = {};
    before.callouts = {};
    before.scenarios[0].repeatBadges = [];
    before.scenarios[0].nodeLabels = { a: "Wide" };
    before.nodes.a.box = [10, 90, 50, 30];
    before.nodes.b.box = [10, 200, 50, 30];
    before.edges.ab.path = "M35 120 V200";
    before.edges.ab.badge = [35, 160];
    before.edges.ab.label = { text: "Go", at: [250, 110] };
    const source = stripGeometry(before);
    const host = {
      name: "host",
      measure: (text: string) => ({
        width: text === "Wide" ? 180 : 20,
        height: 10,
        ascent: 8,
      }),
    };
    const after = structuredClone(before);
    if (kind === "label") after.edges.ab.label!.at = [100, 110];
    else after.edges.ab.badge = [110, 106];
    const saved = structuredClone({ source, before, after });
    const refinement =
      widthEm === undefined ? undefined : { measurer: host, widthEm };
    const safe = (base: typeof before, candidate: typeof before) =>
      safeJointSketch(source, base, candidate, host, refinement);
    // Independent SVG ink: x=10+10, baseline=90+30/2+4.5, ascent=8.
    // The label's [100,102,20,10] and the number's centre [110,106]
    // lie inside [20,101.5,180,10], outside the box ending at x=60.
    if (kind === "label") {
      const [x, y] = after.edges.ab.label!.at;
      expect(x).toBeGreaterThan(60);
      expect(Math.min(x + 20, 200) - Math.max(x, 20)).toBe(20);
      expect(Math.min(y + 2, 111.5) - Math.max(y - 8, 101.5)).toBe(9.5);
    } else {
      const [x, y] = after.edges.ab.badge;
      expect(x).toBeGreaterThan(60);
      expect(x).toBeLessThan(200);
      expect(y).toBeGreaterThan(101.5);
      expect(y).toBeLessThan(111.5);
    }
    expect(safe(before, after)).toBe(false);
    expect(safe(after, after)).toBe(true);
    expect(safe(after, before)).toBe(true);
    expect({ source, before, after }).toEqual(saved);
    delete after.scenarios[0].nodeLabels;
    expect(safe(before, after)).toBe(true);
    // A boundary touch remains tight, not a new hard contact.
    if (kind === "label") {
      after.scenarios[0].nodeLabels = { a: "Wide" };
      after.edges.ab.label!.at = [200, 110];
      expect(safe(before, after)).toBe(true);
    }
  },
);
