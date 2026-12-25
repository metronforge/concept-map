import { expect, test } from "vitest";
import { followOffset } from "../../src/dom/follow-dot";

test.each([
  [80, 20, 100, 400, 80],
  [80, 50, 100, 400, 80],
  [80, 80, 100, 400, 80],
  [80, 15, 100, 400, 75],
  [80, 85, 100, 400, 85],
  [4, 10, 100, 400, 0],
  [295, 95, 100, 400, 300],
  [0, 95, 100, 100, 0],
])(
  "scroll %i with dot %i, viewport %i and content %i gives %i",
  (start, dot, visible, width, expected) => {
    expect(followOffset(start, dot, visible, width)).toBe(expected);
  },
);
