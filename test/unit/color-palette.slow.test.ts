import { expect, test } from "vitest";
import fc from "fast-check";
import { generateTheme } from "../../src/color/generate.js";
import { checkColors } from "../../src/color/check.js";
import { ColorError } from "../../src/color/errors.js";

const ids = (n: number) => Array.from({ length: n }, (_, i) => `layer${i + 1}`);
const worst = (theme: ReturnType<typeof generateTheme>) =>
  Math.min(...checkColors(theme).metrics.pairs.map((p) => p.distance));

// Removing simulations from the objective or using one lightness loses these targets.
test.each([
  [4, 0.102, 0.102],
  [6, 0.063, 0.075],
  [8, 0.055, 0.056],
])("%i default layers reach both prototype targets", (n, light, dark) => {
  expect(worst(generateTheme(ids(n), "light"))).toBeGreaterThanOrEqual(light);
  expect(worst(generateTheme(ids(n), "dark"))).toBeGreaterThanOrEqual(dark);
});

test("generated defaults have no hard defects for one to eight layers", () => {
  for (let n = 1; n <= 8; n++) {
    for (const mode of ["light", "dark"] as const) {
      const theme = generateTheme(ids(n), mode);
      expect(Object.keys(theme.layers)).toEqual(ids(n));
      expect(
        checkColors(theme).defects.filter((d) => d.severity === "hard"),
      ).toEqual([]);
      for (const hex of [theme.accent, ...Object.values(theme.layers)])
        expect(hex).toMatch(/^#[0-9a-f]{6}$/);
    }
  }
});

test("search is deterministic and preserves fixed hex spelling", () => {
  fc.assert(
    fc.property(fc.integer({ min: 1, max: 8 }), (n) => {
      for (const mode of ["light", "dark"] as const) {
        const fixed = { layer1: mode === "light" ? "#753646" : "#DAA4B2" };
        const a = generateTheme(ids(n), mode, { fixed });
        expect(a).toEqual(generateTheme(ids(n), mode, { fixed }));
        expect(a.layers.layer1).toBe(fixed.layer1);
        expect(
          checkColors(a).defects.filter((d) => d.severity === "hard"),
        ).toEqual([]);
        const defaults = generateTheme(ids(n), mode);
        expect(defaults).toEqual(generateTheme(ids(n), mode));
        expect(
          checkColors(defaults).defects.filter((d) => d.severity === "hard"),
        ).toEqual([]);
      }
    }),
    { numRuns: 8 },
  );
});

test("fixed conflicts remain visible to the checker", () => {
  const theme = generateTheme(["a", "b"], "light", {
    fixed: { a: "#753646", b: "#753646" },
  });
  expect(theme.layers).toEqual({ a: "#753646", b: "#753646" });
  expect(checkColors(theme).defects).toContainEqual(
    expect.objectContaining({
      kind: "indistinct",
      severity: "hard",
      path: "layers.a",
    }),
  );
});

test("invalid fixed colours and nonfinite hues use ColorError", () => {
  expect(() => generateTheme(["a"], "light", { fixed: { a: "red" } })).toThrow(
    ColorError,
  );
  expect(() => generateTheme(["a"], "light", { accentHue: NaN })).toThrow(
    ColorError,
  );
});

test("accent hue wraps by whole turns and empty layers retain checked bases", () => {
  for (const mode of ["light", "dark"] as const) {
    const theme = generateTheme([], mode);
    expect(theme.layers).toEqual({});
    expect(checkColors(theme).defects).toEqual([]);
    expect(generateTheme(["a"], mode, { accentHue: -105 })).toEqual(
      generateTheme(["a"], mode, { accentHue: 615 }),
    );
  }
});

test("layer ids do not read inherited fixed colours", () => {
  expect(generateTheme(["constructor"], "light", { fixed: {} })).toEqual(
    generateTheme(["constructor"], "light"),
  );
});
