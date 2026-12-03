import { expect, test } from "vitest";
import fc from "fast-check";
import { checkColors } from "../../src/color/check.js";
import { ColorError } from "../../src/color/errors.js";
import type { Theme } from "../../src/color/types.js";

const defaults: Theme = {
  base: {
    bg: "#ffffff",
    node: "#ffffff",
    fg: "#202124",
    mutedFg: "#666666",
    border: "#b4b8be",
  },
  accent: "#285bb5",
  layers: { fallback: "#4d5156" },
};
const clean = (): Theme => ({ ...defaults, layers: {} });
/** The default before 4 Dec 2026, indistinct from the accent for tritanopia. */
const former: Theme = { ...defaults, layers: { fallback: "#526a8a" } };

test("the default layer colour is distinct from the accent for every vision", () => {
  const report = checkColors(defaults);
  expect(report.defects).toEqual([]);
  const distances = report.metrics.pairs[0].distances;
  expect(Object.keys(distances)).toHaveLength(4);
  // Above the advice threshold (0.06), not only the hard one (0.04).
  for (const d of Object.values(distances)) expect(d).toBeGreaterThan(0.06);
});

test("the former default layer colour had the tritanopia defect", () => {
  const report = checkColors(former);
  expect(report.defects).toHaveLength(1);
  expect(report.defects[0]).toMatchObject({
    kind: "indistinct",
    severity: "hard",
    path: "layers.fallback",
    values: { other: "accent", vision: "tritanopia" },
  });
});

test("text and meaningful lines are checked against both backgrounds", () => {
  const theme = clean();
  theme.base = { ...theme.base, node: "#777777" };
  const report = checkColors(theme);
  expect(report.defects).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        kind: "contrast",
        path: "base.mutedFg",
        values: expect.objectContaining({
          background: "base.node",
          minimum: 4.5,
        }),
      }),
      expect.objectContaining({
        kind: "contrast",
        path: "accent",
        values: expect.objectContaining({
          background: "base.node",
          minimum: 3,
        }),
      }),
    ]),
  );
  expect(checkColors(clean()).defects).toEqual([]);
  expect(
    report.metrics.contrasts.find(
      (m) => m.path === "base.fg" && m.background === "base.bg",
    )?.ratio,
  ).toBeCloseTo(16.09895, 4);
});

test("layers require line contrast, not text contrast", () => {
  const report = checkColors({
    ...clean(),
    accent: "#000",
    layers: { a: "#888" },
  });
  expect(report.defects).toEqual([]);
  expect(
    report.metrics.contrasts.find((m) => m.path === "layers.a")?.ratio,
  ).toBeCloseTo(3.544886, 5);
});

test("equal layer colours always give a hard indistinct defect", () => {
  fc.assert(
    fc.property(fc.integer({ min: 0, max: 0xffffff }), (value) => {
      const hex = `#${value.toString(16).padStart(6, "0")}`;
      const report = checkColors({ ...clean(), layers: { a: hex, b: hex } });
      expect(report.defects).toContainEqual({
        kind: "indistinct",
        severity: "hard",
        path: "layers.a",
        values: { other: "layers.b", distance: 0, vision: "normal" },
      });
    }),
  );
});

test("distance bands separate advice from hard defects", () => {
  const report = checkColors({
    ...clean(),
    accent: "#000",
    layers: { a: "#555", b: "#646464" },
  });
  expect(report.defects.filter((d) => d.kind === "indistinct")).toEqual([
    expect.objectContaining({
      severity: "advice",
      values: expect.objectContaining({ other: "layers.b" }),
    }),
  ]);
});

test("more than six layers is advice even with no strict mode", () => {
  expect(
    checkColors({
      ...clean(),
      layers: Object.fromEntries(
        Array.from({ length: 7 }, (_, i) => [`l${i}`, "#555"]),
      ),
    }).defects,
  ).toContainEqual({
    kind: "tooManyLayers",
    severity: "advice",
    path: "layers",
    values: { count: 7, maximum: 6 },
  });
});

test.each(["red", "#abcd", "#12345678", "#12", "#ggg", " #fff", "#fff\n"])(
  "rejects non-opaque-hex %j with its path",
  (hex) => {
    expect(() => checkColors({ ...clean(), layers: { broken: hex } })).toThrow(
      ColorError,
    );
    expect(() => checkColors({ ...clean(), layers: { broken: hex } })).toThrow(
      /layers.broken/,
    );
  },
);

test("validates every role including decorative borders and optional ghosts", () => {
  expect(() =>
    checkColors({
      ...clean(),
      base: { ...defaults.base, border: "transparent" },
    }),
  ).toThrow(/base.border/);
  expect(() =>
    checkColors({ ...clean(), ghost: { text: "#999", line: "rgb(0,0,0)" } }),
  ).toThrow(/ghost.line/);
  expect(
    checkColors({ ...clean(), accent: "#ABC" }).metrics.contrasts[0],
  ).toBeDefined();
});

test("strict throws hard defects and preserves the complete report", () => {
  try {
    checkColors(former, { strict: true });
    expect.fail("expected a hard colour defect");
  } catch (error) {
    expect(error).toBeInstanceOf(ColorError);
    expect((error as ColorError).report).toEqual(checkColors(former));
  }
  expect(() =>
    checkColors(
      { ...clean(), accent: "#000", layers: { a: "#555", b: "#646464" } },
      { strict: true },
    ),
  ).not.toThrow();
});

test("ghost floors exempt inactive marks from normal contrast minima", () => {
  const report = checkColors({
    ...clean(),
    accent: "#000",
    ghost: { text: "#aaa", line: "#ddd" },
  });
  expect(report.defects).toEqual([]);
  const low = checkColors({
    ...clean(),
    ghost: { text: "#eee", line: "#fff" },
  });
  expect(low.defects.filter((d) => d.kind === "ghostFloor")).toHaveLength(4);
});

test("ghost order checks text, each normal line, and the current accent", () => {
  const equal = checkColors({
    ...clean(),
    ghost: { text: "#202124", line: "#666" },
  });
  expect(equal.defects.filter((d) => d.kind === "ghostOrder")).toHaveLength(6);
  const reversed = checkColors({
    ...clean(),
    accent: "#888",
    layers: { a: "#000" },
    ghost: { text: "#aaa", line: "#ddd" },
  });
  expect(reversed.defects).toContainEqual(
    expect.objectContaining({
      kind: "ghostOrder",
      path: "ghost.line",
      values: expect.objectContaining({
        normalPath: "layers.a",
        current: expect.any(Number),
      }),
    }),
  );
});

test("checking does not change host colours", () => {
  const before = structuredClone(defaults);
  checkColors(defaults);
  expect(defaults).toEqual(before);
});

test.each([null, undefined, [], "#fff", 42])(
  "malformed theme root %j stays inside the ColorError boundary",
  (value) => {
    expect(() => checkColors(value as unknown as Theme)).toThrow(ColorError);
  },
);
