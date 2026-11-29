import { expect, it } from "vitest";
import { solveLinearEqualities } from "../../../src/layout/relations/linear.js";
import { checkLinearEqualities } from "../../../src/layout/relations/check-linear.js";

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

it("keeps large integer equalities exact", () => {
  const relation = {
    kind: "linear" as const,
    terms: [{ variable: "middle", coefficient: 2n }],
    constant: 18014398509481985n,
  };
  const result = solveLinearEqualities(["middle"], [relation]);
  expect(result).toEqual({
    status: "determined",
    values: [{ numerator: 18014398509481985n, denominator: 2n }],
  });
  expect(checkLinearEqualities(["middle"], [relation], result)).toBe(true);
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

it("checks each linear status against the original equations", () => {
  const variables = ["a", "b"];
  const sum = {
    kind: "linear" as const,
    terms: [
      { variable: "a", coefficient: 1 },
      { variable: "b", coefficient: 1 },
    ],
    constant: 2,
  };
  const fixed = {
    kind: "linear" as const,
    terms: [{ variable: "a", coefficient: 1 }],
    constant: 1,
  };
  const conflict = { ...sum, constant: 3 };
  expect(
    checkLinearEqualities(
      variables,
      [sum, fixed],
      solveLinearEqualities(variables, [sum, fixed]),
    ),
  ).toBe(true);
  expect(
    checkLinearEqualities(
      variables,
      [sum],
      solveLinearEqualities(variables, [sum]),
    ),
  ).toBe(true);
  expect(
    checkLinearEqualities(
      variables,
      [sum, conflict],
      solveLinearEqualities(variables, [sum, conflict]),
    ),
  ).toBe(true);
  expect(
    checkLinearEqualities(variables, [sum], {
      status: "determined",
      values: [
        { numerator: 1n, denominator: 1n },
        { numerator: 1n, denominator: 1n },
      ],
    }),
  ).toBe(false);
  expect(
    checkLinearEqualities(variables, [sum], {
      status: "underdetermined",
      particular: [
        { numerator: 2n, denominator: 1n },
        { numerator: 0n, denominator: 1n },
      ],
      basis: [],
    }),
  ).toBe(false);
  expect(
    checkLinearEqualities(variables, [sum, conflict], {
      status: "contradictory",
      witness: [
        { numerator: 1n, denominator: 1n },
        { numerator: 0n, denominator: 1n },
      ],
    }),
  ).toBe(false);
});
