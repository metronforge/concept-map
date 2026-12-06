import fc from "fast-check";
import { expect, test } from "vitest";
import { ResolvedMapSchema } from "../../../src/schema.js";
import { placeNumbers } from "../../../src/layout/stages/number-placement.js";
import fixture from "../../fixtures/map.json" with { type: "json" };

// #264 missing partition: movable arrow/repeat numbers clear the rectangle
// but touch a reachable node attachment. Rectangle-only obstacles miss it.
for (const kind of ["callout", "visit"] as const)
  test.each(["arrow", "repeat"])(
    `%s numbers clear a node's ${kind} near the viewport edge`,
    (number) => {
      fc.assert(
        fc.property(
          fc.integer({ min: 40, max: 100 }),
          fc.integer({ min: 8, max: 40 }),
          (x, y) => {
            const map = ResolvedMapSchema.parse(fixture);
            map.viewBox = [300, 300];
            map.nodes.a.box = [x, y, 50, 30];
            map.nodes.b.box = [200, 200, 50, 30];
            map.callouts = kind === "callout" ? { "1": ["a"] } : {};
            const scenario = map.scenarios[0];
            scenario.display.nodeBadges = kind === "visit";
            const origin: [number, number] =
              kind === "callout" ? [x - 9, y + 4] : [x + 59, y + 2];
            const id = number === "arrow" ? "step:ab" : "repeat:0:end";
            delete map.edges.ab.badge;
            const repeat = scenario.repeatBadges![0];
            scenario.repeatBadges = [];
            if (number === "arrow") map.edges.ab.badge = origin;
            else scenario.repeatBadges = [{ ...repeat, at: origin }];
            const before = structuredClone(map);
            const result = placeNumbers(map);
            const at =
              number === "arrow"
                ? result.edges.ab.badge!
                : result.scenarios[0].repeatBadges![0].at;
            // Independent circle oracle: both rendered marks have radius 8.
            const cx = kind === "callout" ? x + 4 : x + 48;
            const cy = kind === "callout" ? y + 4 : y + 2;
            expect(Math.hypot(at[0] - cx, at[1] - cy)).toBeGreaterThanOrEqual(
              16,
            );
            expect(at.every((v) => v >= 8 && v <= 292)).toBe(true);
            expect(result.nodes).toEqual(before.nodes);
            expect(result.edges.ab.path).toBe(before.edges.ab.path);
            expect(map).toEqual(before);
            expect(placeNumbers(result)).toEqual(result);
            expect(placeNumbers(map, new Set([id]))).toEqual(map);
          },
        ),
        { seed: 264, numRuns: 20 },
      );
    },
  );
