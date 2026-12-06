import { expect, test } from "vitest";
import fc from "fast-check";
import { ResolvedMapSchema } from "../../../src/schema";
import { check } from "../../../src/layout/stages/report";
import fixture from "../../fixtures/map.json" with { type: "json" };

// The circle's farthest point is between chord samples, 0.001 outside.
test.each([0, 1, 2, 3])(
  "checks arc extrema across viewport edge %s",
  (side) => {
    for (const reverse of [false, true]) {
      for (const relative of [false, true]) {
        for (const clipped of [false, true]) {
          const map = ResolvedMapSchema.parse(fixture);
          map.viewBox = [-100, -200, 200, 200];
          const point = (t: number) => {
            const x = 150 + (clipped ? 0.001 : -0.001) + 50 * Math.cos(t);
            const y = 100 + 50 * Math.sin(t);
            return side === 0
              ? [100 - x, y - 200]
              : side === 1
                ? [y - 100, -x]
                : side === 2
                  ? [x - 100, y - 200]
                  : [y - 100, x - 200];
          };
          const [start, end] = (reverse ? [2, -1] : [-1, 2]).map(point);
          const sweep = reverse === (side === 0 || side === 3) ? 1 : 0;
          const target = relative ? end.map((v, i) => v - start[i]) : end;
          map.edges.ab.path = `M${start.join(" ")} ${relative ? "a" : "A"}50 50 0 0 ${sweep} ${target.join(" ")}`;
          expect(check(map, map).viewport.includes("line:ab")).toBe(clipped);
        }
      }
    }
  },
);

test("checks rotated ellipse bounds with an independent geometric oracle", () => {
  fc.assert(
    fc.property(
      fc.integer({ min: 20, max: 60 }),
      fc.integer({ min: 10, max: 30 }),
      fc.integer({ min: 1, max: 89 }),
      fc.boolean(),
      (rx, ry, degrees, clipped) => {
        const angle = (degrees * Math.PI) / 180;
        const c = Math.cos(angle),
          s = Math.sin(angle);
        // x = cx + rx*cos(angle)*cos(t) - ry*sin(angle)*sin(t).
        // Its amplitude is hypot(rx*cos(angle), ry*sin(angle)).
        const cx =
          200 - Math.hypot(rx * c, ry * s) + (clipped ? 0.0001 : -0.0001);
        const extremum = Math.atan2(-ry * s, rx * c);
        const point = (t: number) => [
          cx + rx * c * Math.cos(t) - ry * s * Math.sin(t),
          100 + rx * s * Math.cos(t) + ry * c * Math.sin(t),
        ];
        const start = point(extremum - 1),
          end = point(extremum + 2);
        const map = ResolvedMapSchema.parse(fixture);
        map.edges.ab.path = `M${start.join(" ")} A${rx} ${ry} ${degrees} 0 1 ${end.join(" ")}`;
        expect(check(map, map).viewport.includes("line:ab")).toBe(clipped);
      },
    ),
    { numRuns: 100 },
  );
});

test.each([0, 1])("checks only the selected arc with sweep %s", (sweep) => {
  for (const large of [0, 1]) {
    const map = ResolvedMapSchema.parse(fixture);
    map.viewBox = [90, 90, 110, 110];
    map.edges.ab.path = `M190 100 A90 90 0 ${large} ${sweep} 100 190`;
    expect(check(map, map).viewport.includes("line:ab")).toBe(large === 1);
  }
});

test.each([
  "M100 100 A0 50 30 1 1 150 150",
  "M100 100 A50 0 30 1 1 150 150",
  "M100 100 A1000 1000 30 1 1 100 100 L150 150",
  "M50 100 A10 10 0 0 1 150 100", // radii corrected to a contained semicircle
])("accepts contained degenerate or corrected arcs: %s", (path) => {
  const map = ResolvedMapSchema.parse(fixture);
  map.edges.ab.path = path;
  expect(check(map, map).viewport).not.toContain("line:ab");
});
