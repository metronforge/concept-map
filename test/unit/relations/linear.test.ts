import { expect, it } from "vitest";
import { solveLinearEqualities } from "../../../src/layout/relations/linear.js";

it("finds exact values when every variable is fixed by equalities", () => {
  const result = solveLinearEqualities(
    ["a", "b"],
    [
      {
        kind: "linear",
        terms: [
          { variable: "a", coefficient: 1 },
          { variable: "b", coefficient: 1 },
        ],
        constant: 3,
      },
      {
        kind: "linear",
        terms: [
          { variable: "a", coefficient: 1 },
          { variable: "b", coefficient: -1 },
        ],
        constant: 0,
      },
    ],
  );
  expect(result).toEqual({
    status: "determined",
    values: [
      { numerator: 3n, denominator: 2n },
      { numerator: 3n, denominator: 2n },
    ],
  });
});

it("returns a null-space basis for free variables", () => {
  const result = solveLinearEqualities(
    ["a", "b", "c"],
    [
      {
        kind: "linear",
        terms: [
          { variable: "a", coefficient: 1 },
          { variable: "b", coefficient: 1 },
        ],
        constant: 2,
      },
    ],
  );
  expect(result).toEqual({
    status: "underdetermined",
    particular: [
      { numerator: 2n, denominator: 1n },
      { numerator: 0n, denominator: 1n },
      { numerator: 0n, denominator: 1n },
    ],
    basis: [
      [
        { numerator: -1n, denominator: 1n },
        { numerator: 1n, denominator: 1n },
        { numerator: 0n, denominator: 1n },
      ],
      [
        { numerator: 0n, denominator: 1n },
        { numerator: 0n, denominator: 1n },
        { numerator: 1n, denominator: 1n },
      ],
    ],
  });
});

it("certifies a contradiction with a left null vector", () => {
  const result = solveLinearEqualities(
    ["a", "b"],
    [
      {
        kind: "linear",
        terms: [
          { variable: "a", coefficient: 1 },
          { variable: "b", coefficient: 1 },
        ],
        constant: 2,
      },
      {
        kind: "linear",
        terms: [
          { variable: "a", coefficient: 2 },
          { variable: "b", coefficient: 2 },
        ],
        constant: 5,
      },
    ],
  );
  expect(result).toEqual({
    status: "contradictory",
    witness: [
      { numerator: -2n, denominator: 1n },
      { numerator: 1n, denominator: 1n },
    ],
  });
});
