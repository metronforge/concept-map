import { expect, test } from "vitest";
import { ResolvedMapSchema } from "../../../src/schema.js";
import { placeAnnotations } from "../../../src/layout/stages/placement.js";
import type { TextMeasurement } from "../../../src/layout/text-measurement.js";
import fixture from "../../fixtures/map.json" with { type: "json" };

// Missing occupied-text partition: labels and arrow/repeat numbers clear the
// node rectangle but cover injected scenario ink. Dropping injection fails it.
test.each(["label", "arrow", "repeat"])(
  "%s placement avoids overflowing node text when supplied",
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
    const result = placeAnnotations(map, new Set(), measure);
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
    expect(placeAnnotations(result, new Set(), measure)).toEqual(result);
    // With no supplied bounds these annotations already clear all obstacles.
    expect(placeAnnotations(map)).toEqual(map);
    const fixed = new Set([
      kind === "label"
        ? "label:ab"
        : kind === "arrow"
          ? "step:ab"
          : `repeat:0:${repeat.step}`,
    ]);
    expect(placeAnnotations(map, fixed, measure)).toEqual(map);
  },
);
