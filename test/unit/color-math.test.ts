import { expect, test } from "vitest";
import fc from "fast-check";
import {
  toLinear,
  fromLinear,
  toOklab,
  fromOklab,
  toOklch,
  fromOklch,
  deltaE,
  type Triple,
} from "../../src/color/space.js";
import { contrast } from "../../src/color/contrast.js";
import { simulate, worstPair } from "../../src/color/vision.js";

function close(actual: Triple, expected: Triple, digits = 6) {
  actual.forEach((value, i) => expect(value).toBeCloseTo(expected[i], digits));
}
const channel = fc.double({ min: 0, max: 1, noNaN: true });
const rgb = fc.tuple(channel, channel, channel);

// Björn Ottosson's updated linear-sRGB matrices (2021-01-25):
// https://bottosson.github.io/posts/oklab/
test.each<[Triple, Triple]>([
  [
    [0, 0, 0],
    [0, 0, 0],
  ],
  [
    [1, 1, 1],
    [1, 0, 0],
  ],
  [
    [1, 0, 0],
    [0.62795536, 0.22486306, 0.1258463],
  ],
  [
    [0, 1, 0],
    [0.86643961, -0.23388757, 0.17949848],
  ],
  [
    [0, 0, 1],
    [0.45201372, -0.03245698, -0.31152815],
  ],
])("OKLab reference for %j", (input, expected) => {
  close(toOklab(input), expected);
  close(fromOklab(expected), input);
});

test("polar coordinates use degrees and normalized hue", () => {
  close(toOklch([0.5, 0, -0.2]), [0.5, 0.2, 270]);
  close(fromOklch([0.5, 0.2, 90]), [0.5, 0, 0.2]);
  close(toOklch([0.5, 0, 0]), [0.5, 0, 0]);
});

test("sRGB transfer function covers both sides of its breakpoints", () => {
  close(toLinear([0, 0.04045, 1]), [0, 0.04045 / 12.92, 1], 10);
  close(fromLinear([0, 0.0031308, 1]), [0, 0.0031308 * 12.92, 1], 10);
});

test("RGB and polar round trips stay within 1e-6", () => {
  fc.assert(
    fc.property(rgb, (input) => {
      const lab = toOklab(input);
      close(fromOklab(fromOklch(toOklch(lab))), input);
      close(fromLinear(toLinear(input)), input, 10);
    }),
    { numRuns: 1000, seed: 140 },
  );
});

test("inverse conversion preserves out-of-gamut values for the generator", () => {
  expect(fromOklab(fromOklch([0.6, 0.4, 30])).some((c) => c < 0 || c > 1)).toBe(
    true,
  );
});

test("WCAG contrast reference values", () => {
  expect(contrast([0, 0, 0], [1, 1, 1])).toBe(21);
  expect(contrast([119 / 255, 119 / 255, 119 / 255], [1, 1, 1])).toBeCloseTo(
    4.47808945,
    7,
  );
});

test("contrast is symmetric and bounded", () => {
  fc.assert(
    fc.property(rgb, rgb, (a, b) => {
      const value = contrast(a, b);
      expect(value).toBe(contrast(b, a));
      expect(value).toBeGreaterThanOrEqual(1);
      expect(value).toBeLessThanOrEqual(21);
      expect(contrast(a, a)).toBe(1);
    }),
    { numRuns: 1000, seed: 141 },
  );
});

test("OKLab distance is unscaled Euclidean distance", () => {
  expect(deltaE([0, 0, 0], [1, 0, 0])).toBe(1);
  expect(deltaE([0.2, 0.1, -0.1], [0.5, 0.5, -0.1])).toBeCloseTo(0.5, 12);
  fc.assert(
    fc.property(rgb, rgb, (a, b) => {
      expect(deltaE(a, b)).toBe(deltaE(b, a));
      expect(deltaE(a, a)).toBe(0);
    }),
  );
});

// Machado severity 1.0 matrices, applied to linear RGB before clamping.
test.each([
  [
    "protanopia",
    [
      [0.152286, 0.114503, 0],
      [1, 0.786281, 0],
      [0, 0.099216, 1],
    ],
  ],
  [
    "deuteranopia",
    [
      [0.367322, 0.280085, 0],
      [0.860646, 0.672501, 0.04294],
      [0, 0.047413, 0.968881],
    ],
  ],
  [
    "tritanopia",
    [
      [1, 0, 0.004733],
      [0, 0.930809, 0.691367],
      [0, 0.147602, 0.3039],
    ],
  ],
] as const)(
  "%s linear primary references and neutral grey",
  (vision, expected) => {
    const primaries: Triple[] = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ];
    primaries.forEach((primary, i) =>
      close(toLinear(simulate(primary, vision)), expected[i], 10),
    );
    close(simulate([0.5, 0.5, 0.5], vision), [0.5, 0.5, 0.5]);
    close(simulate([0, 0, 0], vision), [0, 0, 0]);
    close(simulate([1, 1, 1], vision), [1, 1, 1]);
  },
);

test("simulation decodes sRGB before applying the matrix", () => {
  close(
    toLinear(simulate([0.5, 0, 0], "protanopia")),
    [0.03259546911947727, 0.024508352708637073, 0],
    8,
  );
});

test("worst pair returns the minimum and names the vision model", () => {
  fc.assert(
    fc.property(rgb, rgb, (a, b) => {
      const result = worstPair(a, b);
      const distances = [
        "normal",
        "protanopia",
        "deuteranopia",
        "tritanopia",
      ].map((model) => {
        const vision = model as Parameters<typeof simulate>[1];
        return deltaE(
          toOklab(simulate(a, vision)),
          toOklab(simulate(b, vision)),
        );
      });
      expect(result.distance).toBe(Math.min(...distances));
      expect(result.distance).toBe(worstPair(b, a).distance);
      expect(result.distance).toBe(
        distances[
          ["normal", "protanopia", "deuteranopia", "tritanopia"].indexOf(
            result.vision,
          )
        ],
      );
      expect(worstPair(a, a)).toEqual({ distance: 0, vision: "normal" });
    }),
  );
  expect(worstPair([1, 0, 0], [0, 1, 0]).vision).toBe("deuteranopia");
});
