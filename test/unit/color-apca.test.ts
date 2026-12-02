import { expect, test } from "vitest";
import { checkColors } from "../../src/color/check.js";
import type { Theme } from "../../src/color/types.js";

// apca-w3 0.1.9 (SA98G); foreground first, signed Lc, not absolute contrast.
// Reference: github.com/Myndex/apca-w3, src/apca-w3.js and test/test.html.
const theme = (foreground: string, background: string): Theme => ({
  base: {
    bg: background,
    node: background,
    fg: foreground,
    mutedFg: foreground,
    border: foreground,
  },
  accent: foreground,
  layers: {},
});

test.each([
  ["#000", "#fff", 106.04067321268862],
  ["#fff", "#000", -107.88473318309848],
  ["#888", "#fff", 63.056469930209424],
  ["#fff", "#888", -68.54146436644962],
  ["#123", "#def", 91.66830811481631],
  ["#def", "#123", -93.06770049484275],
  ["#123", "#444", 8.32326136957393],
  ["#444", "#123", -7.526878460278154],
  ["#fefefe", "#fff", 0],
  ["#444", "#444", 0],
])("reports APCA Lc for %s on %s", (fg, bg, expected) => {
  const report = checkColors(theme(fg, bg));
  for (const metric of report.metrics.contrasts)
    expect(metric.apcaLc).toBeCloseTo(expected, 9);
});

test("low APCA contrast never adds a defect or throws in strict mode", () => {
  const report = checkColors(theme("#888", "#fff"));
  // WCAG text fails, but meaningful lines pass despite their informational Lc.
  expect(report.defects.map((d) => d.path)).toEqual([
    "base.fg",
    "base.fg",
    "base.mutedFg",
    "base.mutedFg",
  ]);
  const host = theme("#888", "#fff");
  host.base.fg = host.base.mutedFg = "#000";
  expect(checkColors(host, { strict: true }).defects).toEqual([]);
});
