import { expect, test } from "vitest";
import fc from "fast-check";
import { check } from "../../../src/layout/index";
import { ResolvedMapSchema } from "../../../src/schema";
import fixture from "../../fixtures/map.json" with { type: "json" };

const geometry = fc.record({
  x: fc.integer({ min: -256, max: 256 }),
  y: fc.integer({ min: -256, max: 256 }),
  width: fc.integer({ min: 16, max: 128 }),
  height: fc.integer({ min: 16, max: 128 }),
  size: fc.constantFrom(8, 16, 32),
  first: fc.integer({ min: 0, max: 16 }).map((n) => n / 64),
  second: fc.integer({ min: 0, max: 16 }).map((n) => n / 64),
});
type Geometry = fc.ArbitraryValue<typeof geometry>;

function contacts(g: Geometry, gap: number, axis: number) {
  const map = ResolvedMapSchema.parse(fixture);
  const at: [number, number] = [g.x, g.y];
  const next: [number, number] = [...at];
  next[axis] += (axis === 0 ? g.width : g.height) + gap;
  map.edges.ab.label = { text: "first", at };
  map.edges.other = { ...map.edges.ab, label: { text: "second", at: next } };
  return check(map, map, {
    textSize: g.size,
    margin: 0.25,
    tolerance: 0.125,
    measureLabel: (text) => ({
      width: g.width,
      height: g.height,
      ascent: 0,
      uncertainty: text === "first" ? g.first : g.second,
    }),
  }).labels.labels;
}

const rounded = (n: number) => Math.round(n * 1000) / 1000;
function expected(g: Geometry, gap: number, band: "tight" | "defect") {
  const uncertainty = g.first + g.second;
  return [
    {
      a: "label:ab",
      b: "label:other",
      band,
      gap: rounded(gap / g.size),
      ...(uncertainty ? { uncertainty: rounded(uncertainty / g.size) } : {}),
    },
  ];
}

test("generated label gaps agree with an independent separating-shift oracle on both axes", () => {
  fc.assert(
    fc.property(geometry, fc.integer({ min: -1024, max: 4096 }), (g, ticks) => {
      // Equal rectangles are shifted along one axis. Since overlap is at most
      // four units and both extents are >= 16, their signed separating shift
      // is exactly ticks/256, independently of the checker's geometry helpers.
      const gap = ticks / 256;
      const lower = gap - g.first - g.second;
      const upper = gap + g.first + g.second;
      const band = upper < -g.size / 8 ? "defect" : "tight";
      for (const axis of [0, 1])
        expect(contacts(g, gap, axis)).toEqual(
          lower >= g.size / 4 ? [] : expected(g, gap, band),
        );
    }),
    { seed: 2272, numRuns: 100 },
  );
});

test("exact margin and tolerance endpoints partition contacts on both axes", () => {
  fc.assert(
    fc.property(geometry, (g) => {
      const allowance = g.first + g.second;
      for (const axis of [0, 1]) {
        // Every generated case checks below, equal and above each endpoint.
        // Equality is clear at the margin and tight at the overlap tolerance.
        for (const [offset, band] of [
          [-1, "tight"],
          [0, "clear"],
          [1, "clear"],
        ] as const) {
          const gap = g.size / 4 + allowance + offset / 256;
          expect(contacts(g, gap, axis)).toEqual(
            band === "clear" ? [] : expected(g, gap, band),
          );
        }
        for (const [offset, band] of [
          [-1, "defect"],
          [0, "tight"],
          [1, "tight"],
        ] as const) {
          const gap = -g.size / 8 - allowance + offset / 256;
          expect(contacts(g, gap, axis)).toEqual(expected(g, gap, band));
        }
      }
    }),
    { seed: 2273, numRuns: 50 },
  );
});

test("two individually finite label allowances cannot overflow their contact sum", () => {
  fc.assert(
    fc.property(geometry, fc.integer({ min: 1, max: 4 }), (g, divisor) => {
      // MC/DC for invalid = NaN(gap) || gap === -Infinity || !finite(sum):
      // (false,false,false) vs (false,false,true), holding gap = 0.
      expect(() => contacts({ ...g, first: 0, second: 0 }, 0, 0)).not.toThrow();
      const allowance = Number.MAX_VALUE / (1 + divisor / 8);
      expect(Number.isFinite(allowance)).toBe(true);
      expect(() =>
        contacts({ ...g, first: allowance, second: allowance }, 0, 0),
      ).toThrow(/contact of label:ab and label:other is not finite/);
    }),
    { seed: 2274, numRuns: 25 },
  );
});
