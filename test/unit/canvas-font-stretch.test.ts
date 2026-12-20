import { expect, test } from "vitest";
import { canvasFontStretch } from "../../src/dom/canvasFontStretch";

test.each([
  ["50%", "ultra-condensed"],
  ["62.5%", "extra-condensed"],
  ["75%", "condensed"],
  ["87.5%", "semi-condensed"],
  ["100%", "normal"],
  ["112.5%", "semi-expanded"],
  ["125%", "expanded"],
  ["150%", "extra-expanded"],
  ["200%", "ultra-expanded"],
  ["100.0%", "normal"],
  ["ultra-condensed", "ultra-condensed"],
  ["extra-condensed", "extra-condensed"],
  ["condensed", "condensed"],
  ["semi-condensed", "semi-condensed"],
  ["normal", "normal"],
  ["semi-expanded", "semi-expanded"],
  ["expanded", "expanded"],
  ["extra-expanded", "extra-expanded"],
  ["ultra-expanded", "ultra-expanded"],
])("maps the computed stretch %s to %s", (computed, expected) => {
  expect(canvasFontStretch(computed)).toBe(expected);
});

test.each(["95%", "", "inherit", "100", "100px", "100x%", "constructor"])(
  "leaves the canvas default for %j",
  (computed) => {
    expect(canvasFontStretch(computed)).toBeUndefined();
  },
);
