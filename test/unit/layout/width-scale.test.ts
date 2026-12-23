import { expect, test } from "vitest";
import { resolvedFixture } from "../fixtures/map";
import { atWidth } from "../../../src/layout/width";

test.each([
  [8, [9.5, 10.5, 12.5]],
  [10.5, [9.5, 10.5, 12.5]],
  [21, [19, 21, 25]],
] as const)("keeps the CSS text hierarchy at base %s", (base, expected) => {
  const map = resolvedFixture();
  map.viewBox = [base * 20, 100];
  const host = {
    name: "font size",
    measure: (_text: string, style: { fontSize: number }) => ({
      width: style.fontSize,
      height: 1,
    }),
  };
  const scaled = atWidth(host, map, 20);
  expect(
    [9.5, 10.5, 12.5].map(
      (fontSize) => scaled.measure("example", { fontSize, mono: false }).width,
    ),
  ).toEqual(expected);
});
