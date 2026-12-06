import { expect, test } from "vitest";
import fc from "fast-check";
import { ResolvedMapSchema } from "../../../src/schema";
import { check } from "../../../src/layout/stages/report";
import fixture from "../../fixtures/map.json" with { type: "json" };

// Each curve reaches -0.01 at t=1/3, between the checker's chord samples.
// The cubic has a nonzero cubic coefficient; the other is quadratic.
const curves = [
  [9.99, -20.01, 39.99],
  [9.99, -8.8988888889, -4.4544444444, 53.3233333333],
];

test.each([0, 1, 2, 3])("detects Bezier excursions across edge %s", (side) => {
  for (const values of curves) {
    for (const shift of [0, 0.02]) {
      const map = ResolvedMapSchema.parse(fixture);
      map.viewBox = [-100, -200, 200, 200];
      const point = (v: number, i: number) => {
        const n = side < 2 ? v + shift : 200 - v - shift;
        const other = 40 + i * 20;
        return side % 2 === 0
          ? `${n - 100} ${other - 200}`
          : `${other - 100} ${n - 200}`;
      };
      const [start, ...controls] = values.map(point);
      map.edges.ab.path = `M${start} ${values.length === 3 ? "Q" : "C"}${controls.join(" ")}`;
      expect(check(map, map).viewport.includes("line:ab")).toBe(shift === 0);
    }
  }
});

test("judges generated quadratic minima independently of chord sampling", () => {
  fc.assert(
    fc.property(
      fc.integer({ min: 1, max: 15 }),
      fc.integer({ min: 20, max: 100 }),
      fc.boolean(),
      (n, scale, clipped) => {
        // x(t) = scale * (t - n/17)^2 + offset; its minimum is offset.
        const t = n / 17;
        const offset = clipped ? -0.0001 : 0.0001;
        const start = scale * t * t + offset;
        const control = start - scale * t;
        const end = scale * (1 - t) ** 2 + offset;
        const map = ResolvedMapSchema.parse(fixture);
        map.edges.ab.path = `M${start} 40 Q${control} 70 ${end} 100`;
        expect(check(map, map).viewport.includes("line:ab")).toBe(clipped);
      },
    ),
    { numRuns: 100 },
  );
});

test.each([
  "M1 40 Q-3 70 9 100", // exact tangent at t=1/4
  "M1 40 Q1 70 1 100", // constant x
  "M1 40 C1 60 1 80 1 100", // constant cubic x
  "M1 40 C2 60 3 80 4 100", // linear cubic x
  "M10 40 C-20 60 40 80 10 100", // two interior stationary points
])("accepts contained curves: %s", (path) => {
  const map = ResolvedMapSchema.parse(fixture);
  map.edges.ab.path = path;
  expect(check(map, map).viewport).not.toContain("line:ab");
});
