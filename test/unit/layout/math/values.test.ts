import { expect, test } from "vitest";
import {
  affineRow,
  coordinateSpace,
  exactRational,
  exactVector,
} from "../../../../src/layout/math/values.js";

const rawSpace = {
  id: "space",
  frame: "origin",
  coordinates: [{ id: "x", unit: "u" }],
};

test("normalizes signed bigint fractions without floating point conversion", () => {
  const enormous = 2n ** 80n + 1n;
  expect(
    exactRational({ numerator: 6n * enormous, denominator: -12n }),
  ).toEqual({ numerator: -enormous, denominator: 2n });
  expect(exactRational({ numerator: 0n, denominator: -99n })).toEqual({
    numerator: 0n,
    denominator: 1n,
  });
  expect(() => exactRational({ numerator: 1n, denominator: 0n })).toThrow(
    RangeError,
  );
  expect(() => exactRational({ numerator: 1, denominator: 2n })).toThrow(
    TypeError,
  );
});

test("coordinates, units and vectors are copied into validated space", () => {
  const input = [{ id: "x", unit: "u" }];
  const space = coordinateSpace({ ...rawSpace, coordinates: input });
  input[0].unit = "changed";
  const scalar = { numerator: 6n, denominator: 2n };
  const row = affineRow(space, {
    relation: "le",
    coefficients: [scalar],
    bound: scalar,
  });
  scalar.numerator = 40n;
  expect(space.coordinates[0].unit).toBe("u");
  expect(row.coefficients[0].numerator).toBe(3n);
  expect(row.bound.numerator).toBe(3n);
  expect(Object.isFrozen(row.coefficients[0])).toBe(true);
});

test("rejects duplicate, dimensionally invalid, sparse, and forged space values", () => {
  expect(() =>
    coordinateSpace({
      ...rawSpace,
      coordinates: [...rawSpace.coordinates, { id: "x", unit: "v" }],
    }),
  ).toThrow(/Duplicate coordinate/);
  const space = coordinateSpace(rawSpace);
  expect(() => exactVector(space, [])).toThrow(RangeError);
  expect(() => exactVector(space, Array(1))).toThrow(/data property/);
  expect(() => exactVector({ ...space }, [])).toThrow(/Unvalidated/);
  expect(() => affineRow(space, { relation: "lt" })).toThrow(/relation/);
});

test("zero-dimensional rows retain their exact bounds", () => {
  const empty = coordinateSpace({ ...rawSpace, coordinates: [] });
  expect(
    affineRow(empty, {
      relation: "eq",
      coefficients: [],
      bound: { numerator: 0n, denominator: 5n },
    }),
  ).toEqual({
    relation: "eq",
    coefficients: [],
    bound: { numerator: 0n, denominator: 1n },
  });
});

test("validates the owned vector rather than a changing Proxy length", () => {
  const space = coordinateSpace(rawSpace);
  let reads = 0;
  const misleading = new Proxy([], {
    get(target, key, receiver) {
      if (key === "length") return reads++ === 0 ? 1 : 0;
      return Reflect.get(target, key, receiver);
    },
  });
  expect(() => exactVector(space, misleading)).toThrow(/dimension mismatch/);
});

test("rejects fractional coordinate length metadata", () => {
  const coordinates = new Proxy([], {
    getOwnPropertyDescriptor(target, key) {
      const descriptor = Reflect.getOwnPropertyDescriptor(target, key);
      return key === "length" ? { ...descriptor, value: 0.5 } : descriptor;
    },
  });
  expect(() => coordinateSpace({ ...rawSpace, coordinates })).toThrow(
    /Invalid array length/,
  );
});
