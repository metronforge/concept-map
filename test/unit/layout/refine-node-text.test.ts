import { expect, test } from "vitest";
import { ResolvedMapSchema } from "../../../src/schema.js";
import { refine } from "../../../src/layout/stages/refine.js";
import type { TextMeasurement } from "../../../src/layout/text-measurement.js";
import fixture from "../../fixtures/map.json" with { type: "json" };

// Missing refinement partition: rectangle-only fixed-annotation selection
// freezes annotations over node ink. Dropping injection at either stage fails.
const labels = {
  name: "test",
  measure: () => ({ width: 20, height: 6, ascent: 5 }),
};
test.each(["label", "arrow", "repeat"])(
  "refinement moves %s annotations off supplied node ink and keeps clear anchors",
  (kind) => {
    const map = ResolvedMapSchema.parse(fixture);
    map.viewBox = [300, 300];
    map.callouts = {};
    map.nodes.a.box = [40, 40, 20, 30];
    map.nodes.b.box = [220, 220, 30, 30];
    map.scenarios[0].display.nodeBadges = false;
    const repeat = map.scenarios[0].repeatBadges![0];
    map.scenarios[0].repeatBadges = [];
    map.edges.ab.path = "M50 70 V235 H220";
    delete map.edges.ab.badge;
    delete map.edges.ab.label;
    map.measurement = { name: "test", labels: {} };
    if (kind === "label") {
      map.edges.ab.label = { text: "go", at: [80, 55] };
      map.measurement.labels.ab = { width: 20, height: 6, ascent: 5 };
    } else if (kind === "arrow") map.edges.ab.badge = [90, 55];
    else map.scenarios[0].repeatBadges = [{ ...repeat, at: [90, 55] }];
    const measure = (node: string): TextMeasurement[] =>
      node === "a"
        ? [
            {
              box: [50, 40, 70, 30],
              fontSize: 10,
              measurement: "measured",
              uncertainty: 0,
            },
          ]
        : [];
    const before = structuredClone(map);
    const result = refine(map, labels, measure);
    if (kind === "label") {
      const [x, y] = result.edges.ab.label!.at;
      expect(x + 20 <= 50 || x >= 120 || y + 1 <= 40 || y - 5 >= 70).toBe(true);
    } else {
      const [x, y] =
        kind === "arrow"
          ? result.edges.ab.badge!
          : result.scenarios[0].repeatBadges![0].at;
      const dx = Math.max(50 - x, 0, x - 120);
      const dy = Math.max(40 - y, 0, y - 70);
      expect(Math.hypot(dx, dy)).toBeGreaterThanOrEqual(8);
    }
    expect(result.nodes).toEqual(before.nodes);
    expect(result.edges.ab.path).toBe(before.edges.ab.path);
    expect(map).toEqual(before);
    expect(refine(result, labels, measure)).toEqual(result);
    // With no supplied bounds these annotations already clear all obstacles.
    expect(refine(map, labels)).toEqual(map);
    // Supplying only contained text must not unfix a clear annotation.
    const contained = (node: string): TextMeasurement[] =>
      measure(node).map((text) => ({ ...text, box: [45, 45, 10, 10] }));
    expect(refine(map, labels, contained)).toEqual(map);
  },
);
