import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { labelMinimum } from "../../src/model/labels";
import { renderFigure } from "../../src/render/figure";
import { resolvedFixture } from "./fixtures/map";

const css = readFileSync("css/concept-map.css", "utf8");

test.each([
  [1, 10.5, [10.5, 12.5, 10.5]],
  [0.6, 10.5, [10.5, 10.5, 10.5]],
  [0.4, 10.5, [10.5, 10.5, 10.5]],
  [1, 8, [10.5, 12.5, 9.5]],
  [0.6, 7, [7.003125, 7.5, 7.003125]],
  [0.4, 4, [4.2, 5, 4]],
])(
  "at scale %s each fitted text class has its own floor of %s px",
  (scale, min, expected) => {
    // Exercise the actual three CSS maxima against the player's conversion.
    const floor = labelMinimum(400, 400 * scale, min);
    expect(floor).toBe(Math.ceil((min * 64) / scale) / 64);
    const sizes = [" > g", " .node text", " .node text.tag"].map((selector) => {
      const rule =
        ".map-ui[data-map-fit] .map svg:not([font-size])" + selector + " {";
      const declaration = css.split(rule)[1].split("}")[0];
      const match = declaration.match(
        /font-size: max\(([\d.]+)px, var\(--cmap-label-min, 0px\)\)/,
      );
      expect(match).not.toBeNull();
      return Math.max(Number(match![1]), floor) * scale;
    });
    sizes.forEach((size, i) => expect(size).toBeCloseTo(expected[i], 12));
  },
);

test("fit adds only the figure attribute, even with a shifted viewBox", () => {
  const map = resolvedFixture();
  map.viewBox = [-20, 10, 424, 700];
  const html = renderFigure(map);
  expect(renderFigure(map, { fit: false })).toBe(html);
  expect(html).not.toContain("data-map-fit");
  const fitted = renderFigure(map, { fit: true });
  expect(fitted).toContain(" data-map-fit");
  expect(fitted.replace(" data-map-fit", "")).toBe(html);
});
