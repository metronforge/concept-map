import { expect, test } from "vitest";
import { estimateText } from "../../../src/layout/text-measurement";
import { measureSvgText } from "../../../src/dom/textBounds";

// A wrong baseline or omitted SVG whitespace collapse changes these bounds.
test("estimates positioned SVG text without requiring a node or map", () => {
  const result = estimateText(
    "  WWW\n\t  ",
    { fontSize: 10, mono: true },
    7,
    19,
  );
  expect(result.box[0]).toBe(7);
  expect(result.box[1]).toBe(9);
  expect(result.box[2]).toBeCloseTo(18.06);
  expect(result.box[3]).toBe(12);
  expect(result).toMatchObject({
    fontSize: 10,
    measurement: "estimated",
    uncertainty: 0,
  });
});

test("keeps proportional glyph widths and letter spacing in shared estimates", () => {
  const style = { fontSize: 20, mono: false };
  const wide = estimateText("WW", style, 0, 0);
  const narrow = estimateText("ii", style, 0, 0);
  const spaced = estimateText("WW", { ...style, letterSpacing: 2 }, 0, 0);
  expect(wide.box[2]).toBeGreaterThan(narrow.box[2]);
  expect(spaced.box[2] - wide.box[2]).toBeCloseTo(4);
});

// Real-font geometry remains a CI browser test; this checks adapter units.
test("reads positioned SVG bounds and the element's own document font", () => {
  const element = {
    getBBox: () => ({ x: -3, y: 21, width: 67, height: 15 }),
    ownerDocument: {
      defaultView: { getComputedStyle: () => ({ fontSize: "18px" }) },
    },
  } as unknown as SVGTextElement;
  expect(measureSvgText(element)).toEqual({
    box: [-3, 21, 67, 15],
    fontSize: 18,
    measurement: "measured",
    uncertainty: 18 / 64,
  });
});

// Missing partition: the size-measurer bridge must retain ink bearings, ascent
// and uncertainty; explicit zero ascent differs from an omitted ascent.
test.each([undefined, 0, 17])(
  "positions injected font metrics (ascent=%s)",
  (ascent) => {
    const result = estimateText(
      "  W\n\t W  ",
      { fontSize: 20, mono: false },
      7,
      19,
      (text, style) => {
        expect(text).toBe("W W");
        expect(style).toEqual({ fontSize: 20, mono: false });
        return { width: 50, height: 24, left: -3, ascent, uncertainty: 0.4 };
      },
    );
    expect(result).toEqual({
      box: [4, 19 - (ascent ?? 20), 50, 24],
      fontSize: 20,
      measurement: "estimated",
      uncertainty: 0.4,
    });
  },
);
