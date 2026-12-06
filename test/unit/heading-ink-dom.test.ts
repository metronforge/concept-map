import { expect, it } from "vitest";
import { headingInk } from "../../src/dom/textBounds";

// The browser owns glyph metrics; these controlled measurements isolate the
// adapter's conversion of bearings, descent and anchoring into map units.
function label(inkHeight = 12) {
  const context = {
    measureText: () => ({
      actualBoundingBoxLeft: 2,
      actualBoundingBoxRight: 22,
      actualBoundingBoxAscent: inkHeight * 0.75,
      actualBoundingBoxDescent: inkHeight * 0.25,
    }),
  };
  const css = {
    font: "italic 24px serif",
    fontSize: "24px",
    letterSpacing: "2px",
    stroke: "red",
    strokeWidth: "6px",
  };
  return {
    textContent: "jgy",
    getComputedTextLength: () => 40,
    ownerDocument: {
      defaultView: { getComputedStyle: () => css },
      createElement: () => ({ getContext: () => context }),
    },
  } as unknown as SVGTextElement;
}

it("converts glyph bearings and descent without losing SVG text advance", () => {
  expect(headingInk(label())).toEqual({
    width: 24,
    advance: 40,
    left: -2,
    height: 12,
    ascent: 9,
    padding: 3,
    uncertainty: 24 / 64,
    provenance: "measured",
  });
});

it("leaves headings without glyph ink to the estimated fallback", () => {
  expect(headingInk(label(0))).toBeUndefined();
});
