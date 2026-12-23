import { expect, test } from "vitest";
import {
  isFar,
  placeWithSlack,
} from "../../../../src/layout/math/slack-place.js";
import { ratio } from "../../../../src/layout/math/rational.js";
import type { PlacementRow } from "../../../../src/layout/math/placement-state.js";

const eq = (id: string, terms: PlacementRow["terms"], bound: bigint) =>
  ({ id, relation: "eq", terms, bound }) as const;
const midpoint = eq(
  "middle",
  [
    ["m", 4n],
    ["a", -2n],
    ["b", -2n],
  ],
  0n,
);
const a = eq("a", [["a", 1n]], 0n);
const b = (at: bigint) => eq("b", [["b", 1n]], at);

test("a midpoint an odd number of ticks apart lands half a tick off", () => {
  // Listed before the boxes it depends on: the order must not matter.
  const point = placeWithSlack(
    ["m", "a", "b"],
    [midpoint, a, b(5n)],
    [{ slack: 2 }],
    [{ coordinate: "m", target: 0n, weight: 1n }],
  );
  expect(point).toEqual([ratio(2n), ratio(0n), ratio(5n)]);
});

test("rows without slack stay exact", () => {
  const rows = [midpoint, a, b(5n)];
  expect(placeWithSlack(["m", "a", "b"], rows, [], [])).toBeUndefined();
});

test("slack does not hide a real contradiction", () => {
  const off = eq("m", [["m", 1n]], 9n);
  expect(
    placeWithSlack(
      ["m", "a", "b"],
      [midpoint, a, b(5n), off],
      [{ slack: 2 }],
      [],
    ),
  ).toBeUndefined();
});

test("a point is far when a coordinate moved more than 32 units", () => {
  const optimum = [ratio(1n, 2n)];
  expect(isFar([ratio(2048n)], optimum)).toBe(false);
  expect(isFar([ratio(2049n)], optimum)).toBe(true);
  expect(isFar([ratio(-2048n)], optimum)).toBe(true);
});
