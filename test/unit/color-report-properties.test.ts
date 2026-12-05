import { expect, test } from "vitest";
import fc from "fast-check";
import { checkColors } from "../../src/color/check.js";
import { ColorError } from "../../src/color/errors.js";
import type { Theme } from "../../src/color/types.js";

const byte = fc.integer({ min: 0, max: 255 });
const gray = (value: number): string =>
  `#${value.toString(16).padStart(2, "0").repeat(3)}`;

// For gray sRGB, the three luminance weights sum to one. This oracle
// uses generated channel values directly, without production colour helpers.
function luminance(value: number): number {
  const channel = value / 255;
  return channel <= 0.04045
    ? channel / 12.92
    : ((channel + 0.055) / 1.055) ** 2.4;
}

// Catches extra sentinel entries and missing or malformed metric records.
test("every generated colour role and pair has a complete metric record", () => {
  fc.assert(
    fc.property(
      fc.record({
        bg: byte,
        node: byte,
        fg: byte,
        mutedFg: byte,
        border: byte,
        accent: byte,
        layers: fc.array(byte, { maxLength: 8 }),
        ghost: fc.option(fc.tuple(byte, byte), { nil: undefined }),
      }),
      ({ bg, node, fg, mutedFg, border, accent, layers, ghost }) => {
        const theme: Theme = {
          base: Object.fromEntries(
            Object.entries({ bg, node, fg, mutedFg, border }).map(([k, v]) => [
              k,
              gray(v),
            ]),
          ) as Theme["base"],
          accent: gray(accent),
          layers: Object.fromEntries(layers.map((v, i) => [`l${i}`, gray(v)])),
          ...(ghost && {
            ghost: { text: gray(ghost[0]), line: gray(ghost[1]) },
          }),
        };
        const roles: [string, number, number][] = [
          ["base.fg", fg, 4.5],
          ["base.mutedFg", mutedFg, 4.5],
          ["base.border", border, 1],
          ["accent", accent, 3],
          ...layers.map((v, i): [string, number, number] => [
            `layers.l${i}`,
            v,
            3,
          ]),
          ...(ghost
            ? ([
                ["ghost.text", ghost[0], 2],
                ["ghost.line", ghost[1], 1.3],
              ] as [string, number, number][])
            : []),
        ];
        const report = checkColors(theme);
        const expected = roles.flatMap(([path, value, minimum]) =>
          (
            [
              ["base.bg", bg],
              ["base.node", node],
            ] as const
          ).map(([background, backdrop]) => {
            const a = luminance(value);
            const b = luminance(backdrop);
            return {
              path,
              background,
              minimum,
              ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
            };
          }),
        );
        expect(report.metrics.contrasts).toHaveLength(expected.length);
        expected.forEach(({ ratio, ...record }, i) => {
          expect(report.metrics.contrasts[i]).toEqual({
            ...record,
            ratio: expect.closeTo(ratio, 10),
          });
        });
        const paths = layers.map((_, i) => `layers.l${i}`);
        const pairs = paths.flatMap((path, i) =>
          [...paths.slice(i + 1), "accent"].map((other) => ({ path, other })),
        );
        expect(report.metrics.pairs).toHaveLength(pairs.length);
        pairs.forEach((pair, i) => {
          const metric = report.metrics.pairs[i];
          expect(metric).toEqual({
            ...pair,
            distance: expect.any(Number),
            vision: expect.stringMatching(
              /^(normal|protanopia|deuteranopia|tritanopia)$/,
            ),
            distances: {
              normal: expect.any(Number),
              protanopia: expect.any(Number),
              deuteranopia: expect.any(Number),
              tritanopia: expect.any(Number),
            },
          });
          for (const distance of Object.values(metric.distances)) {
            expect(Number.isFinite(distance)).toBe(true);
            expect(distance).toBeGreaterThanOrEqual(0);
          }
          expect(metric.distance).toBe(
            Math.min(...Object.values(metric.distances)),
          );
          expect(metric.distances[metric.vision]).toBe(metric.distance);
        });
      },
    ),
  );
});

// Catches some -> every for both empty and mixed reports. For A=strict,
// B=hasHard, independence pairs are 01/11 and 10/11 respectively.
test("strict mode rejects exactly reports containing hard defects", () => {
  fc.assert(
    fc.property(fc.integer({ min: 0, max: 80 }), byte, (fg, border) => {
      const base = {
        bg: "#fff",
        node: "#fff",
        fg: gray(fg),
        mutedFg: gray(fg),
        border: gray(border),
      };
      const partitions = [
        { layers: {}, hard: false, advice: false },
        { layers: { a: "#555", b: "#646464" }, hard: false, advice: true },
        { layers: { a: "#555", b: "#555" }, hard: true, advice: false },
        {
          layers: Object.fromEntries(
            Array.from({ length: 7 }, (_, i) => [`l${i}`, "#555"]),
          ),
          hard: true,
          advice: true,
        },
      ];
      for (const { layers, hard, advice } of partitions) {
        const theme: Theme = { base, accent: "#000", layers };
        const report = checkColors(theme, { strict: false });
        expect(report.defects.some((d) => d.severity === "hard")).toBe(hard);
        expect(report.defects.some((d) => d.severity === "advice")).toBe(
          advice,
        );
        if (hard) {
          let caught: unknown;
          try {
            checkColors(theme, { strict: true });
          } catch (error) {
            caught = error;
          }
          expect(caught).toBeInstanceOf(ColorError);
          expect((caught as ColorError).report).toEqual(report);
        } else {
          expect(checkColors(theme, { strict: true })).toEqual(report);
        }
      }
    }),
  );
});
