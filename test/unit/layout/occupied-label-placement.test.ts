import fc from "fast-check";
import { expect, test } from "vitest";
import { ResolvedMapSchema } from "../../../src/schema.js";
import { placeLabels } from "../../../src/layout/stages/label-placement.js";
import fixture from "../../fixtures/map.json" with { type: "json" };

// Missing partition from #264: label placement sees an attached circle even
// when the label clears the node rectangle. Ignoring occupied extents fails it.
test.each(["callout", "visit"])(
  "labels clear a reachable %s without moving node boxes or routes",
  (kind) => {
    fc.assert(
      fc.property(
        fc.integer({ min: 40, max: 100 }),
        fc.integer({ min: 40, max: 100 }),
        (x, y) => {
          const map = ResolvedMapSchema.parse(fixture);
          map.viewBox = [300, 300];
          map.nodes.a.box = [x, y, 50, 30];
          map.nodes.b.box = [200, 200, 50, 30];
          map.callouts = kind === "callout" ? { "1": ["a"] } : {};
          map.scenarios[0].display.nodeBadges = kind === "visit";
          map.scenarios[0].repeatBadges = [];
          delete map.edges.ab.badge;
          map.edges.ab.path = `M${x + 25} ${y + 30} V215 H200`;
          const left = kind === "callout" ? x - 18 : x + 50;
          map.edges.ab.label = { text: "go", at: [left, y - 3] };
          map.measurement = {
            name: "test",
            labels: { ab: { width: 20, height: 6, ascent: 5 } },
          };
          const before = structuredClone(map);
          const result = placeLabels(map);
          const [lx, baseline] = result.edges.ab.label!.at;
          const cx = kind === "callout" ? x + 4 : x + 48;
          const cy = kind === "callout" ? y + 4 : y + 2;
          // Independent circle/rectangle oracle, radius 8 at text size 10.5.
          const dx = Math.max(lx - cx, 0, cx - lx - 20);
          const dy = Math.max(baseline - 5 - cy, 0, cy - baseline - 1);
          expect(Math.hypot(dx, dy)).toBeGreaterThanOrEqual(8);
          expect(result.nodes).toEqual(map.nodes);
          expect(result.edges.ab.path).toBe(map.edges.ab.path);
          expect(map).toEqual(before);
          expect(placeLabels(result)).toEqual(result);
        },
      ),
      { seed: 264, numRuns: 20 },
    );
  },
);
