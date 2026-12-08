import { expect, test } from "vitest";
import {
  gridMember,
  gridMembers,
  integer,
  member,
  type FiniteGrid,
  type Formula,
  type Point,
} from "./exact-membership";

const point = (...coordinates: bigint[]): Point => coordinates.map(integer);
const equality = (coefficients: Point, right: bigint): Formula => ({
  coefficients,
  right: integer(right),
  relation: "eq",
});
const bounded: FiniteGrid = {
  step: integer(1n),
  axes: [{ origin: integer(0n), first: -1n, last: 1n }],
};

test("bounded grid exclusion cannot exclude a rational half-tick witness", () => {
  const halfTick = equality(point(2n), 1n);
  expect(member(halfTick, [[1n, 2n]])).toBe(true);
  expect(gridMember(bounded, [[1n, 2n]])).toBe(false);
  expect([...gridMembers(halfTick, bounded)]).toEqual([]);
  // Identical indices and step, different original origin.
  const shifted = {
    ...bounded,
    axes: [{ ...bounded.axes[0], origin: [1n, 2n] } as const],
  };
  expect(gridMember(shifted, [[1n, 2n]])).toBe(true);
  expect([...gridMembers(halfTick, shifted)]).toEqual([[[1n, 2n]]]);
});

test("missing a finite grid point cannot exclude a point outside its box", () => {
  const outside = equality(point(1n), 2n);
  expect([...gridMembers(outside, bounded)]).toEqual([]);
  expect(member(outside, point(2n))).toBe(true);
  expect(gridMember(bounded, point(2n))).toBe(false);
});

test("OR branches remain alternatives and repeated rows preserve membership", () => {
  const left = equality(point(1n, -2n), -1n);
  const right = equality(point(1n, 2n), 1n);
  const grid = { ...bounded, axes: [bounded.axes[0], bounded.axes[0]] };
  expect([
    ...gridMembers({ or: [{ and: [left, left] }, right] }, grid),
  ]).toEqual([point(-1n, 0n), point(-1n, 1n), point(1n, 0n), point(1n, 1n)]);
  expect([...gridMembers({ and: [left, right] }, grid)]).toEqual([]);
});

test("zero coordinates give one empty tuple and an empty interval gives none", () => {
  expect([...gridMembers({ and: [] }, { ...bounded, axes: [] })]).toEqual([[]]);
  expect([...gridMembers({ or: [] }, { ...bounded, axes: [] })]).toEqual([]);
  expect([
    ...gridMembers(
      { and: [] },
      {
        ...bounded,
        axes: [{ ...bounded.axes[0], first: 1n, last: 0n }],
      },
    ),
  ]).toEqual([]);
});

test("tampering with a negative fractional coefficient changes exact membership", () => {
  const row = equality(
    [
      [-2n, 3n],
      [1n, 2n],
    ],
    0n,
  );
  const witness: Point = [
    [3n, 7n],
    [4n, 7n],
  ];
  expect(member(row, witness)).toBe(true);
  expect(
    member(
      equality(
        [
          [2n, 3n],
          [1n, 2n],
        ],
        0n,
      ),
      witness,
    ),
  ).toBe(false);
  expect(() => member(row, [[1n, 0n]])).toThrow();
});
